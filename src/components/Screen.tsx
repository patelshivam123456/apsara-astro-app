import { createAppStyles, night } from "@/hooks/useAppStyles";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { PropsWithChildren } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, spacing } from "@/constants/theme";

type Props = PropsWithChildren<{
  onRefresh?: () => void | Promise<unknown>;
  scroll?: boolean;
  padded?: boolean;
}>;

export function Screen({ children, onRefresh, scroll = true, padded = true }: Props) {
  const styles = useStyles();
  const pageRefresh = usePageRefresh({ onRefresh });
  const content = <View style={[styles.content, padded && styles.padded]}>{children}</View>;

  return (
    <SafeAreaView style={styles.safe}>
      {scroll ? (
        <ScrollView {...pageRefresh} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: dark ? night.background[0] : colors.cream },
  scroll: { flexGrow: 1 },
  content: { flex: 1 },
  padded: { padding: spacing.lg, gap: spacing.lg }
}));
