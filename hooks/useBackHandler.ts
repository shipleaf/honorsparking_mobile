import { useEffect, useRef, useState } from "react";
import { Animated, BackHandler, Platform } from "react-native";
import { RefObject } from "react";
import { WebView } from "react-native-webview";
import { WEB_URL, NavState } from "@/constants/env";

export function useBackHandler(
  webViewRef: RefObject<WebView>,
  navState: NavState
): {
  showExitToast: boolean;
  fadeAnim: Animated.Value;
} {
  const [showExitToast, setShowExitToast] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const backPressRef = useRef<number>(0);

  const showToast = () => {
    setShowExitToast(true);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setTimeout(() => {
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }).start(() => setShowExitToast(false));
      }, 1500);
    });
  };

  useEffect(() => {
    const handleBackPress = () => {
      const isRootPage =
        navState.url === `${WEB_URL}/` || navState.url === `${WEB_URL}/login`;

      if (navState.canGoBack && !isRootPage) {
        webViewRef.current?.goBack();
      } else {
        const now = Date.now();
        if (backPressRef.current && now - backPressRef.current < 1500) {
          BackHandler.exitApp();
        } else {
          backPressRef.current = now;
          if (Platform.OS === "android") {
            showToast();
          }
        }
      }
      return true;
    };

    BackHandler.addEventListener("hardwareBackPress", handleBackPress);
    return () => {
      BackHandler.removeEventListener("hardwareBackPress", handleBackPress);
    };
  }, [navState]);

  return { showExitToast, fadeAnim };
}
