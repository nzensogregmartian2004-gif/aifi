import { useTranslation } from "react-i18next";
import React from "react";
import { View, Text } from "react-native";
import { ScreenTitle } from "../components/ui";
import ChatThread from "../components/ChatThread";
import { colors } from "../theme";

export default function MessagesScreen() {
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: 60 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <ScreenTitle subtitle={t("messages.subtitle")}>
          Messages
        </ScreenTitle>
      </View>
      <ChatThread getUrl="/client/messages" postUrl="/client/messages" myRole="CLIENT" />
    </View>
  );
}
