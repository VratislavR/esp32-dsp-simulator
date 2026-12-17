// Náhrada Arduino jadra pre ESP32 v simulátore. Čas je simulovaný, vstupy a výstupy rieši worker v JS.
#pragma once
#include <algorithm>
#include <math.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <string>

#define SIM_HOST(n) __attribute__((import_module("host"), import_name(n)))
#define SIM_EXPORT(n) __attribute__((export_name(n)))
extern "C" {
SIM_HOST("adc") double sim_adc(int pin, double t);
SIM_HOST("din") int sim_din(int pin, double t);
SIM_HOST("out") void sim_out(int pin, int kind, double value, double t);   // kind: 0 digital, 1 DAC, 2 PWM
SIM_HOST("mode") void sim_mode(int pin, int mode);
SIM_HOST("print") void sim_print(const char *s, int n);
SIM_HOST("rx") int sim_rx(int peek);
}

inline double sim_t = 0;                                // simulovaný čas [us]
inline double sim_adc_us = 90, sim_dac_us = 8, sim_loop_us = 3;
inline int sim_adc_bits = 12;

typedef uint8_t byte;
typedef bool boolean;
typedef unsigned int word;
using std::min;
using std::max;
using std::abs;

#define HIGH 1
#define LOW 0
#define INPUT 0x01
#define OUTPUT 0x03
#define INPUT_PULLUP 0x05
#define INPUT_PULLDOWN 0x09
#define LED_BUILTIN 2
#define DAC1 25
#define DAC2 26
#define PI 3.1415926535897932384626433832795
#define HALF_PI 1.5707963267948966192313216916398
#define TWO_PI 6.283185307179586476925286766559
#define DEC 10
#define HEX 16
#define BIN 2
#define F(s) (s)
#define PROGMEM
#define IRAM_ATTR
#define constrain(v, lo, hi) ((v) < (lo) ? (lo) : ((v) > (hi) ? (hi) : (v)))
#define bitRead(v, b) (((v) >> (b)) & 1)
#define sq(x) ((x) * (x))

inline uint32_t micros() { sim_t += 0.2; return (uint32_t)(uint64_t)sim_t; }
inline uint32_t millis() { sim_t += 0.2; return (uint32_t)(uint64_t)(sim_t / 1000); }
inline void delay(uint32_t ms) { sim_t += ms * 1000.0; }
inline void delayMicroseconds(uint32_t us) { sim_t += us; }
inline void yield() {}

inline void pinMode(int pin, int mode) { sim_mode(pin, mode); }
inline void digitalWrite(int pin, int v) { sim_t += 0.1; sim_out(pin, 0, v ? 1 : 0, sim_t); }
inline int digitalRead(int pin) { sim_t += 0.1; return sim_din(pin, sim_t); }

inline void analogReadResolution(int bits) { sim_adc_bits = constrain(bits, 9, 12); }
template <class T> inline void analogSetAttenuation(T) {}
inline int analogRead(int pin) {
  double v = sim_adc(pin, sim_t);                       // vzorka na začiatku prevodu
  sim_t += sim_adc_us;
  return (int)lround(v / 3.3 * ((1 << sim_adc_bits) - 1));
}
inline void dacWrite(int pin, uint8_t v) { sim_t += sim_dac_us; sim_out(pin, 1, v / 255.0, sim_t); }
inline void analogWrite(int pin, int v) { sim_t += 1; sim_out(pin, 2, constrain(v, 0, 255) / 255.0, sim_t); }

inline long map(long x, long a, long b, long c, long d) { return (x - a) * (d - c) / (b - a) + c; }
inline long random(long hi) { return hi > 0 ? rand() % hi : 0; }
inline long random(long lo, long hi) { return hi > lo ? lo + rand() % (hi - lo) : lo; }
inline void randomSeed(unsigned long s) { srand(s); }

inline std::string sim_num(unsigned long long v, int base) {
  std::string s;
  do s.insert(s.begin(), "0123456789ABCDEF"[v % base]); while (v /= base);
  return s;
}
class String : public std::string {
public:
  using std::string::string;
  String(const std::string &s) : std::string(s) {}
  String(int v) : std::string(std::to_string(v)) {}
  String(unsigned v) : std::string(std::to_string(v)) {}
  String(long v) : std::string(std::to_string(v)) {}
  String(unsigned long v) : std::string(std::to_string(v)) {}
  String(double v, int d = 2) { char b[64]; snprintf(b, sizeof b, "%.*f", d, v); assign(b); }
  int toInt() const { return atoi(c_str()); }
  float toFloat() const { return atof(c_str()); }
};
template <class T, class = std::enable_if_t<std::is_arithmetic_v<T>>>
inline String operator+(const String &a, T b) { return String(static_cast<const std::string &>(a) + String(b)); }

struct SimSerial {
  double char_us = 10e6 / 115200;
  void begin(unsigned long baud) { if (baud) char_us = 10e6 / baud; }
  void flush() {}
  operator bool() const { return true; }
  size_t write(const char *s, size_t n) { sim_t += n * char_us; sim_print(s, (int)n); return n; }
  size_t write(uint8_t c) { return write((const char *)&c, 1); }
  size_t print(const std::string &s) { return write(s.data(), s.size()); }
  size_t print(const char *s) { return write(s, strlen(s)); }
  size_t print(char c) { return write(&c, 1); }
  size_t print(double v, int d = 2) { return print(String(v, d)); }
  size_t print(long long v, int base = DEC) {
    if (base == DEC && v < 0) return print("-" + sim_num(-(unsigned long long)v, base));
    return print(sim_num(v, base));
  }
  size_t print(unsigned long long v, int base = DEC) { return print(sim_num(v, base)); }
  size_t print(int v, int base = DEC) { return base == DEC ? print((long long)v) : print((unsigned long long)(unsigned)v, base); }
  size_t print(long v, int base = DEC) { return print((int)v, base); }
  size_t print(unsigned v, int base = DEC) { return print((unsigned long long)v, base); }
  size_t print(unsigned long v, int base = DEC) { return print((unsigned long long)v, base); }
  size_t println() { return print("\r\n"); }
  template <class... A> size_t println(A... a) { size_t n = print(a...); return n + println(); }
  size_t printf(const char *f, ...) {
    char b[256];
    va_list a;
    va_start(a, f);
    int n = vsnprintf(b, sizeof b, f, a);
    va_end(a);
    return n > 0 ? write(b, std::min(n, (int)sizeof b - 1)) : 0;
  }
  int available() { sim_t += 0.1; return sim_rx(1) >= 0; }
  int peek() { return sim_rx(1); }
  int read() { return sim_rx(0); }
};
inline SimSerial Serial;

void setup();
void loop();

extern "C" {
SIM_EXPORT("sim_config") inline void sim_config(double adc, double dac, double lp) {
  sim_adc_us = adc; sim_dac_us = dac; sim_loop_us = lp;
}
SIM_EXPORT("sim_setup") inline void sim_setup() { setup(); }
// spúšťa loop(), kým simulovaný čas nedosiahne `until`, a vráti skutočne dosiahnutý čas
SIM_EXPORT("sim_run") inline double sim_run(double until) {
  while (sim_t < until) { loop(); sim_t += sim_loop_us; }
  return sim_t;
}
}
// inline funkcie bez použitia by prekladač vynechal
__attribute__((used)) inline void *sim_keep[] = { (void *)sim_config, (void *)sim_setup, (void *)sim_run };
