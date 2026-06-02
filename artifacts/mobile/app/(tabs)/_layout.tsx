import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { Tabs } from "expo-router";
import React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

type TabIconName = React.ComponentProps<typeof Feather>["name"];

const TAB = {
  green: "#18C486",
  inkMuted: "#A3ADA8",
  white: "rgba(255,255,255,0.92)",
  shadow: "#B8C8C0",
};

function TabIcon({
  name,
  color,
  focused,
  center,
}: {
  name: TabIconName;
  color: string;
  focused: boolean;
  center?: boolean;
}) {
  if (center) {
    return (
      <View style={styles.centerButton}>
        <Feather name="maximize" size={25} color="#041C14" />
      </View>
    );
  }
  return (
    <View style={styles.iconWrap}>
      <Feather name={name} size={21} color={focused ? TAB.green : color} />
    </View>
  );
}

function TabLabel({
  label,
  focused,
}: {
  label: string;
  focused: boolean;
}) {
  return (
    <Text style={[styles.label, { color: focused ? TAB.green : TAB.inkMuted }]}>
      {label}
    </Text>
  );
}

export default function TabLayout() {
  const isWeb = Platform.OS === "web";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: TAB.green,
        tabBarInactiveTintColor: TAB.inkMuted,
        tabBarShowLabel: true,
        tabBarStyle: {
          position: "absolute",
          left: 22,
          right: 22,
          bottom: isWeb ? 16 : 14,
          height: 58,
          borderRadius: 23,
          overflow: "visible",
          borderTopWidth: 0,
          backgroundColor: "transparent",
          ...Platform.select({
            ios: {
              shadowColor: TAB.shadow,
              shadowOpacity: 0.5,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 7 },
            },
            android: { elevation: 18 },
            default: {},
          }),
          paddingTop: 5,
          paddingBottom: 5,
        },
        tabBarBackground: () => (
          <BlurView intensity={92} tint="light" style={styles.tabBackground}>
            <View style={styles.tabBackgroundOverlay} />
          </BlurView>
        ),
        tabBarItemStyle: {
          height: 50,
          paddingVertical: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Accueil",
          tabBarLabel: ({ focused }) => <TabLabel label="Accueil" focused={focused} />,
          tabBarIcon: ({ color, focused }) => <TabIcon name="home" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="carte"
        options={{
          title: "Carte",
          tabBarLabel: ({ focused }) => <TabLabel label="Carte" focused={focused} />,
          tabBarIcon: ({ color, focused }) => <TabIcon name="map" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="scanner"
        options={{
          title: "Scanner",
          tabBarLabel: () => null,
          tabBarIcon: ({ color, focused }) => <TabIcon name="maximize" color={color} focused={focused} center />,
        }}
      />
      <Tabs.Screen
        name="journal"
        options={{
          title: "Journal",
          tabBarLabel: ({ focused }) => <TabLabel label="Journal" focused={focused} />,
          tabBarIcon: ({ color, focused }) => <TabIcon name="square" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="planner"
        options={{
          title: "Planifier",
          href: null,
          tabBarLabel: ({ focused }) => <TabLabel label="Planifier" focused={focused} />,
          tabBarIcon: ({ color, focused }) => <TabIcon name="calendar" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profil",
          tabBarLabel: ({ focused }) => <TabLabel label="Profil" focused={focused} />,
          tabBarIcon: ({ color, focused }) => <TabIcon name="user" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="coach"
        options={{
          title: "Coach",
          href: null,
          tabBarStyle: { display: "none" },
          tabBarLabel: ({ focused }) => <TabLabel label="Coach" focused={focused} />,
          tabBarIcon: ({ color, focused }) => <TabIcon name="message-circle" color={color} focused={focused} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBackground: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 23,
    overflow: "hidden",
  },
  tabBackgroundOverlay: {
    flex: 1,
    backgroundColor: TAB.white,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: "rgba(228,235,231,0.78)",
  },
  iconWrap: {
    width: 32,
    height: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontFamily: "Inter_900Black",
    fontSize: 10,
    lineHeight: 12,
    marginTop: -2,
  },
  centerButton: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: TAB.green,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -25,
    ...Platform.select({
      ios: {
        shadowColor: TAB.green,
        shadowOpacity: 0.35,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 7 },
      },
      android: { elevation: 18 },
    }),
  },
});
