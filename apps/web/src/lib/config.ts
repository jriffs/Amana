/**
 * Public runtime config for Amana web.
 * Server-only secrets (relayer API key) live in $env/static/private.
 */

export const config = {
  rpcUrl: import.meta.env.PUBLIC_RPC_URL ?? 'https://soroban-testnet.stellar.org',
  networkPassphrase:
    import.meta.env.PUBLIC_NETWORK_PASSPHRASE ?? 'Test SDF Network ; September 2015',
  accountWasmHash:
    import.meta.env.PUBLIC_ACCOUNT_WASM_HASH ??
    'c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1',
  webauthnVerifierAddress:
    import.meta.env.PUBLIC_WEBAUTHN_VERIFIER_ADDRESS ??
    'CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F',
  nativeTokenContract:
    import.meta.env.PUBLIC_NATIVE_TOKEN_CONTRACT ??
    'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
  /** Deployed AmanaCore C-address — required for contract calls */
  amanaCoreId: import.meta.env.PUBLIC_AMANA_CORE_ID ?? '',
  /**
   * Same-origin proxy that forwards to OpenZeppelin Channels.
   * The real API key never leaves the server.
   */
  relayerProxyUrl: import.meta.env.PUBLIC_RELAYER_PROXY_URL ?? '/api/send',
  appName: 'Amana',
  rpName: 'Amana'
} as const;

/** stellar-accounts v0.8.0 + prior builds accepted for connect/sign */
export const acceptedWasmHashes = [
  'c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1',
  '203e2970d9fed24fb5fca2e0aeebb3c1e4648b76dd6601567178e6474c9fec6f',
  '1b5f4534a76322da2ad7c745f6900857a6802b0ca79850c35a03561df997785a'
];
