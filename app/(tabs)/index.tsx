import React, { useRef, useState } from "react";
import {
  SafeAreaView,
  StyleSheet,
  View,
  Image,
  Animated,
  Text,
} from "react-native";
import { WebView } from "react-native-webview";
import { WEB_URL, NavState } from "@/constants/env";
import { useNotifications } from "@/hooks/useNotifications";
import { useDeepLink } from "@/hooks/useDeepLink";
import { useBackHandler } from "@/hooks/useBackHandler";
import { useWebViewBridge } from "@/hooks/useWebViewBridge";

export default function WebViewScreen() {
  const webViewRef = useRef<WebView>(null);
  const [navState, setNavState] = useState<NavState>({
    url: "",
    canGoBack: false,
  });
  const [isWebViewReady, setIsWebViewReady] = useState(false);

  const { expoPushToken } = useNotifications(webViewRef);
  useDeepLink(webViewRef);
  const { showExitToast, fadeAnim } = useBackHandler(webViewRef, navState);
  const { handleWebViewMessage, handleShouldStartLoadWithRequest } =
    useWebViewBridge(webViewRef, expoPushToken);

  return (
    <SafeAreaView style={{ flex: 1 }}>
      {!isWebViewReady && (
        <View style={styles.splashContainer}>
          <Image
            source={require("../../assets/images/splash-image.png")}
            style={styles.splashImage}
            resizeMode="contain"
          />
        </View>
      )}
      <WebView
        ref={webViewRef}
        source={{ uri: `${WEB_URL}/` }}
        userAgent="Honors-WebView"
        onLoadEnd={() => setIsWebViewReady(true)}
        onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
        originWhitelist={["*"]}
        onNavigationStateChange={(nav) =>
          setNavState({ url: nav.url, canGoBack: nav.canGoBack })
        }
        onMessage={handleWebViewMessage}
        style={{ flex: 1, opacity: isWebViewReady ? 1 : 0 }}
      />
      {showExitToast && (
        <Animated.View style={[styles.toast, { opacity: fadeAnim }]}>
          <Text style={styles.toastText}>
            한번 더 클릭하면 앱이 종료됩니다.
          </Text>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 10,
    backgroundColor: "#fff",
  },
  splashImage: {
    width: "100%",
    height: "100%",
  },
  toast: {
    position: "absolute",
    bottom: 50,
    alignSelf: "center",
    backgroundColor: "rgba(0, 0, 0, 0.75)",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  toastText: {
    color: "#fff",
    fontSize: 14,
  },
});
