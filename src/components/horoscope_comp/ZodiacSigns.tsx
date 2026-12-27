import { createAppStyles, night } from "@/hooks/useAppStyles";
import { useRef, useState } from "react";
import { Image, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";

import { homePalette as palette } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { horoscopeSigns } from "./constants";

export const rashiNames = ["Mesh", "Vrishabh", "Mithun", "Kark", "Singh", "Kanya", "Tula", "Vrishchik", "Dhanu", "Makar", "Kumbh", "Meen"];
export const signDates = ["Mar 21 – Apr 19", "Apr 20 – May 20", "May 21 – Jun 20", "Jun 21 – Jul 22", "Jul 23 – Aug 22", "Aug 23 – Sep 22", "Sep 23 – Oct 22", "Oct 23 – Nov 21", "Nov 22 – Dec 21", "Dec 22 – Jan 19", "Jan 20 – Feb 18", "Feb 19 – Mar 20"];

export function ZodiacPortrait({ index, size }: { index: number; size: number }) {
  const styles = useStyles();
  return (
    <View style={[styles.portrait, { width: size + 4, height: size + 4, borderRadius: (size + 4) / 2 }]}>
      <Image
        source={require("@/assets/zodiac-portraits.webp")}
        resizeMode="stretch"
        style={{ position: "absolute", width: size * 4, height: size * 3, left: -(index % 4) * size, top: -Math.floor(index / 4) * size }}
      />
    </View>
  );
}

const tileWidth = 86;
const gap = 8;

export function ZodiacSigns({ selectedIndex, onSelect }: { selectedIndex: number; onSelect: (index: number) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const rail = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  function center(index: number, viewport: number, animated: boolean) {
    const x = 16 + index * (tileWidth + gap) + (tileWidth - viewport) / 2;
    rail.current?.scrollTo({ x: Math.max(0, x), animated });
  }

  return (
    <ScrollView
      ref={rail}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.rail}
      contentContainerStyle={styles.signs}
      onLayout={({ nativeEvent }) => {
        setWidth(nativeEvent.layout.width);
        center(selectedIndex, nativeEvent.layout.width, false);
      }}
      onContentSizeChange={() => { if (width) center(selectedIndex, width, false); }}
    >
      {horoscopeSigns.map((item, index) => (
        <Pressable
          key={item.key}
          accessibilityRole="button"
          accessibilityState={{ selected: index === selectedIndex }}
          onPress={() => { onSelect(index); center(index, width, true); }}
          style={[styles.signTile, index === selectedIndex && styles.signSelected]}
        >
          <ZodiacPortrait index={index} size={42} />
          <Text style={styles.signName} numberOfLines={1}>{t(item.label)}</Text>
          <Text style={styles.rashi} numberOfLines={1}>{t(rashiNames[index])}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  rail: { marginHorizontal: -16 },
  signs: { gap, paddingHorizontal: 16 },
  signTile: { width: tileWidth, minHeight: 94, alignItems: "center", justifyContent: "center", gap: 3, borderRadius: 14, borderWidth: 1, borderColor: dark ? night.border : "#F1D886", backgroundColor: dark ? night.raised : palette.card },
  signSelected: { backgroundColor: dark ? night.raised : "#FFE4A3", borderColor: dark ? night.border : "#E87900" },
  portrait: { overflow: "hidden", borderWidth: 2, borderColor: dark ? night.border : "#F1D886", backgroundColor: dark ? night.raised : "#FFE4A3" },
  signName: { color: dark ? night.ink : palette.ink, fontSize: 12, fontWeight: "600" },
  rashi: { color: dark ? night.muted : palette.muted, fontSize: 11, fontWeight: "400" },
}));
