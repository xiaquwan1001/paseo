import { memo, useCallback, useId, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { Square, Volume2 } from "lucide-react-native";
import { StyleSheet } from "react-native-unistyles";
import { ICON_SIZE } from "@/styles/theme";
import {
  speakWithSystemVoice,
  stopSystemSpeech,
  useIsSystemSpeechActive,
} from "@/audio/system-tts";

const speakButtonStylesheet = StyleSheet.create((theme) => ({
  container: {
    alignSelf: "center",
    padding: theme.spacing[1],
  },
  iconIdle: {
    color: theme.colors.foregroundMuted,
  },
  iconActive: {
    color: theme.colors.foreground,
  },
}));

interface AssistantSpeakButtonProps {
  getContent: () => string;
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Reads the reply with the device's own speech engine (system TTS). Press again
 * while it is reading to stop.
 */
export const AssistantSpeakButton = memo(function AssistantSpeakButton({
  getContent,
  containerStyle,
}: AssistantSpeakButtonProps) {
  const { t } = useTranslation();
  const id = useId();
  const isSpeaking = useIsSystemSpeechActive(id);

  const handlePress = useCallback(() => {
    if (isSpeaking) {
      void stopSystemSpeech();
      return;
    }
    const text = getContent();
    if (!text) return;
    void speakWithSystemVoice(id, text);
  }, [getContent, id, isSpeaking]);

  const pressableStyle = useMemo(
    () => [speakButtonStylesheet.container, containerStyle],
    [containerStyle],
  );

  return (
    <Pressable
      onPress={handlePress}
      style={pressableStyle}
      accessibilityRole="button"
      accessibilityLabel={
        isSpeaking ? t("message.actions.stopSpeaking") : t("message.actions.speakMessage")
      }
      testID="assistant-speak-button"
    >
      {({ hovered }) => {
        const iconColor = hovered
          ? speakButtonStylesheet.iconActive.color
          : speakButtonStylesheet.iconIdle.color;
        return isSpeaking ? (
          <Square size={ICON_SIZE.sm} color={iconColor} fill={iconColor} />
        ) : (
          <Volume2 size={ICON_SIZE.sm} color={iconColor} />
        );
      }}
    </Pressable>
  );
});
