import { useEffect, useState } from "react";
import { Redirect, Tabs } from "expo-router";

import { TabBar } from "@/components/cancly/tab-bar";
import { checkOnboarded, peekOnboarded } from "@/lib/onboarding";

export default function TabLayout() {
  const [onboarded, setOnboarded] = useState<boolean | null>(peekOnboarded());

  useEffect(() => {
    if (onboarded === null) checkOnboarded().then(setOnboarded);
  }, []);

  if (onboarded === null) return null;
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: "transparent" },
      }}
      tabBar={(props) => <TabBar {...props} />}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="calendar" />
      <Tabs.Screen name="stats" />
      <Tabs.Screen name="savings" />
    </Tabs>
  );
}
