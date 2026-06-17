// jest-expo doesn't auto-mock AsyncStorage; use the official mock so modules that
// import it (e.g. lib/i18n, lib/rates) load under the test harness.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
