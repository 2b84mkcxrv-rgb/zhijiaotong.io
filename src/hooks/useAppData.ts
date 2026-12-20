import { useSyncExternalStore } from 'react';
import { subscribe, getState } from '../services/dataService';
import { subscribeLocal, getLocalSnapshot } from '../services/localService';

export function useData() {
  return useSyncExternalStore(subscribe, getState, getState);
}
export function useLocal() {
  return useSyncExternalStore(subscribeLocal, getLocalSnapshot, getLocalSnapshot);
}
