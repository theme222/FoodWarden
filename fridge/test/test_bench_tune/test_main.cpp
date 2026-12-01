#include <Arduino.h>
#include <unity.h>

#include "bench_tune.h"

void setUp() {}
void tearDown() {}

void test_bench_constants() {
  TEST_ASSERT_EQUAL_UINT8(15, fridge_config::BENCH_BRIGHTNESS);
  TEST_ASSERT_EQUAL_UINT32(800, fridge_config::BENCH_PULSE_MS);
  TEST_ASSERT_EQUAL_UINT32(20, fridge_config::BENCH_INTERVAL_S);
}

void test_format_settings() {
  char buf[24];
  int len = benchTuneFormatSettings(buf, sizeof(buf));
  TEST_ASSERT_GREATER_THAN(0, len);
  TEST_ASSERT_EQUAL_STRING("B15 800MS 20S", buf);
}

void setup() {
  UNITY_BEGIN();
  RUN_TEST(test_bench_constants);
  RUN_TEST(test_format_settings);
  UNITY_END();
}

void loop() {}
