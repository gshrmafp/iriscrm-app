import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Person } from '@/services/api/people.api';

const KEY = 'iris.recentPeople';
const MAX = 6;
type Recent = Pick<Person, 'userId' | 'name'>;

// Colleagues you opened recently, newest first (this device only).
export async function loadRecentPeople(): Promise<Recent[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]') as Recent[];
  } catch {
    return [];
  }
}

export async function rememberPerson(p: Recent) {
  const list = (await loadRecentPeople()).filter(r => r.userId !== p.userId);
  await AsyncStorage.setItem(KEY, JSON.stringify([{ userId: p.userId, name: p.name }, ...list].slice(0, MAX))).catch(() => undefined);
}

export async function clearRecentPeople() {
  await AsyncStorage.removeItem(KEY).catch(() => undefined);
}
