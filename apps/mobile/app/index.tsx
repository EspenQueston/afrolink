import React from 'react';
import { Redirect } from 'expo-router';

export default function MobileIndex() {
  return <Redirect href="/(tabs)/explore" />;
}
