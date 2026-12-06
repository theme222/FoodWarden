#ifndef CRYPTO_H_
#define CRYPTO_H_

#include <stddef.h>
#include <stdint.h>
#include <string.h>

#include <mbedtls/gcm.h>

#include "config.h"
#include "telemetry_types.h"

// Total encoded size for `count` samples: 32 + count * 14 (0 if count is invalid).
static inline size_t telemetryPacketLen(uint8_t count) {
  if (count < 1 || count > fridge_config::NODE_BATCH_SIZE) return 0;
  return sizeof(TelemetryHeader) + 1 + static_cast<size_t>(count) * sizeof(SensorSample) +
         fridge_config::TELEMETRY_TAG_LEN;
}

// Builds the encrypted GATT value described in interface/FUC.md §4:
//   header (AAD, plaintext) | AES-128-GCM ciphertext of SensorPacketPayload | tag
// IV = session_salt (8 bytes) + counter (4 bytes, little-endian). The caller
// must never reuse a (session_salt, counter) pair with the same key.
// Returns the number of bytes written to `out`, or 0 on invalid arguments
// (count outside 1..6, small buffer) or an encryption failure.
static inline size_t buildEncryptedPacket(const uint8_t key[16], const char node_id[2],
                                          const uint8_t session_salt[8], uint32_t counter,
                                          const SensorSample *samples, uint8_t count,
                                          uint8_t *out, size_t out_cap) {
  const size_t total = telemetryPacketLen(count);
  if (total == 0 || out == nullptr || out_cap < total || key == nullptr || node_id == nullptr ||
      session_salt == nullptr || samples == nullptr) {
    return 0;
  }

  // Plaintext AAD header, written directly into the output buffer.
  TelemetryHeader header;
  header.version = fridge_config::TELEMETRY_PROTOCOL_VERSION;
  memcpy(header.node_id, node_id, sizeof(header.node_id));
  memcpy(header.session_salt, session_salt, sizeof(header.session_salt));
  header.counter = counter; // ESP32 is little-endian, matching the <B2s8sI layout
  memcpy(out, &header, sizeof(header));

  // Plaintext payload: sample_count followed by only the used samples.
  const size_t payload_len = 1 + static_cast<size_t>(count) * sizeof(SensorSample);
  uint8_t payload[sizeof(SensorPacketPayload)];
  payload[0] = count;
  memcpy(payload + 1, samples, static_cast<size_t>(count) * sizeof(SensorSample));

  // IV = session_salt (8) + counter (4, little-endian)
  uint8_t iv[fridge_config::TELEMETRY_IV_LEN];
  memcpy(iv, session_salt, 8);
  memcpy(iv + 8, &header.counter, 4);

  uint8_t *ciphertext = out + sizeof(header);
  uint8_t *tag = ciphertext + payload_len;

  mbedtls_gcm_context ctx;
  mbedtls_gcm_init(&ctx);
  int rc = mbedtls_gcm_setkey(&ctx, MBEDTLS_CIPHER_ID_AES, key, 128);
  if (rc == 0) {
    rc = mbedtls_gcm_crypt_and_tag(&ctx, MBEDTLS_GCM_ENCRYPT, payload_len, iv, sizeof(iv), out,
                                   sizeof(header), payload, ciphertext,
                                   fridge_config::TELEMETRY_TAG_LEN, tag);
  }
  mbedtls_gcm_free(&ctx);

  return rc == 0 ? total : 0;
}

#endif // CRYPTO_H_
