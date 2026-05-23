/**
 * Mock for expo-notifications — prevents "Cannot find native module 'ExpoPushTokenManager'"
 * in jest test environment.
 */
'use strict'

const AndroidImportance = {
  DEFAULT: 3,
  HIGH: 4,
  LOW: 2,
  MAX: 5,
  MIN: 1,
  NONE: 0,
  UNKNOWN: -1,
}

const AndroidNotificationVisibility = {
  PRIVATE: 0,
  PUBLIC: 1,
  SECRET: -1,
  UNKNOWN: 3,
}

module.exports = {
  AndroidImportance,
  AndroidNotificationVisibility,
  setNotificationChannelAsync: jest.fn(() => Promise.resolve()),
  setNotificationCategoryAsync: jest.fn(() => Promise.resolve()),
  getNotificationCategoriesAsync: jest.fn(() => Promise.resolve([])),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  removeNotificationSubscription: jest.fn(),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('mock-id')),
  dismissAllNotificationsAsync: jest.fn(() => Promise.resolve()),
  getExpoPushTokenAsync: jest.fn(() => Promise.resolve({ data: 'ExponentPushToken[mock]' })),
  getDevicePushTokenAsync: jest.fn(() => Promise.resolve({ data: 'mock-device-token', type: 'android' })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted', granted: true })),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted', granted: true })),
  useLastNotificationResponse: jest.fn(() => null),
  usePermissions: jest.fn(() => [{ status: 'granted', granted: true }, jest.fn()]),
  setNotificationHandler: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  cancelAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve()),
}
