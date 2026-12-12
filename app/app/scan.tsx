import { useEffect, useRef, useState } from "react";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Pressable,
  Platform,
  TextInput,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  AppText,
  Card,
  DemoNotice,
  PageHeader,
  PrimaryButton,
  ProductRow,
  Screen,
  SecondaryButton,
  Pill,
  fontFamily,
  usePalette,
} from "@/components/nutriscan-ui";
import {
  filterProductsByHalal,
  isHalalEligible,
  productByBarcode,
  products,
  t,
} from "@/lib/nutriscan-data";
import { useNutriScan } from "@/lib/nutriscan-state";

const normalizeBarcode = (value: string) =>
  value
    .trim()
    .replace(/[০-৯]/g, (digit) => String("০১২৩৪৫৬৭৮৯".indexOf(digit)));

export default function ScanScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ barcode?: string }>();
  const { language, halalMode } = useNutriScan();
  const palette = usePalette();
  const [permission, requestPermission] = useCameraPermissions();
  const [barcode, setBarcode] = useState(
    typeof params.barcode === "string" ? params.barcode : "",
  );
  const [notFoundCode, setNotFoundCode] = useState("");
  const [halalBlockedCode, setHalalBlockedCode] = useState("");
  const [permissionMessage, setPermissionMessage] = useState("");
  const [inputMessage, setInputMessage] = useState("");
  // Web can open the device camera through getUserMedia (https or localhost only).
  const [webCameraSupported, setWebCameraSupported] = useState(true);
  // Back/front switch for browsers that expose more than one camera.
  const [facing, setFacing] = useState<"back" | "front">("back");
  // A live camera reports the same barcode every few hundred milliseconds.
  const lastScanRef = useRef<{ code: string; at: number } | null>(null);


  /**
   * Web camera quality: expo-camera asks for `video: { facingMode }` with no
   * resolution, so browsers hand back 640x480 and the preview looks soft on a
   * high-DPI screen. Raise the same track the barcode detector reads and ask for
   * continuous autofocus when the device exposes it.
   */
  useEffect(() => {
    if (Platform.OS !== "web" || !permission?.granted) return;
    let tries = 0;
    const timer = setInterval(() => {
      const video = typeof document !== "undefined" ? document.querySelector("video") : null;
      const stream = video?.srcObject as MediaStream | null;
      const track = stream?.getVideoTracks?.()[0];
      if (!track) {
        if (++tries > 40) clearInterval(timer);
        return;
      }
      clearInterval(timer);
      void (async () => {
        try {
          // focusMode is an image-capture extension missing from lib.dom.
          const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & {
            focusMode?: string[];
          };
          const constraints: Record<string, unknown> = {};
          if (caps.width?.max) constraints.width = { ideal: Math.min(1920, caps.width.max) };
          if (caps.height?.max) constraints.height = { ideal: Math.min(1080, caps.height.max) };
          if (Array.isArray(caps.focusMode) && caps.focusMode.includes("continuous")) {
            constraints.focusMode = "continuous";
          }
          if (Object.keys(constraints).length) {
            await track.applyConstraints(constraints as MediaTrackConstraints);
          }
        } catch {
          // Keep whatever stream the browser already gave us.
        }
      })();
    }, 250);
    return () => clearInterval(timer);
  }, [permission?.granted]);

  useEffect(() => {
    // The scanner route can be revisited with a new barcode while mounted.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (typeof params.barcode === "string") setBarcode(params.barcode);
  }, [params.barcode]);

  useEffect(() => {
    // Kept out of render so the static web export and the app render identically.
    if (Platform.OS !== "web") return;
    const supported =
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!supported) setWebCameraSupported(false);
  }, []);

  const openCode = (raw: string) => {
    const code = normalizeBarcode(raw);
    if (!code) {
      setInputMessage(
        language === "en"
          ? "Enter the barcode digits from the package."
          : "প্যাকেটের বারকোডের অঙ্কগুলো লিখুন।",
      );
      return;
    }
    setInputMessage("");
    const product = productByBarcode(code);
    if (product) {
      if (halalMode && !isHalalEligible(product)) {
        setHalalBlockedCode(code);
        setNotFoundCode("");
        return;
      }
      router.replace({ pathname: "/product/[id]", params: { id: product.id } });
    } else {
      setBarcode(code);
      if (halalMode) {
        setHalalBlockedCode(code);
        setNotFoundCode("");
      } else {
        setNotFoundCode(code);
        setHalalBlockedCode("");
      }
    }
  };
  const handleBarcodeScanned = ({ data }: { data: string }) => {
    const code = normalizeBarcode(data);
    if (!code) return;
    // Ignore the same code while the detector is still reading it (web polls the frame).
    const now = Date.now();
    const last = lastScanRef.current;
    if (last && last.code === code && now - last.at < 2000) return;
    lastScanRef.current = { code, at: now };
    openCode(code);
  };

  const openContribution = () =>
    router.push({
      pathname: "/(tabs)/contribute",
      params: { barcode: notFoundCode || normalizeBarcode(barcode) },
    });

  return (
    <Screen contentStyle={{ gap: 17 }}>
      <PageHeader
        title={t(language, "scannerTitle")}
        subtitle={t(language, "scannerHelp")}
        back={() => (router.canGoBack() ? router.back() : router.replace("/"))}
      />

      <>
          {permission?.granted ? (
            <View
              style={{
                aspectRatio: 4 / 3,
                borderRadius: 22,
                overflow: "hidden",
                backgroundColor: palette.forestDeep,
                borderWidth: 1,
                borderColor: palette.line,
              }}
            >
              <CameraView
                style={{ flex: 1 }}
                facing={facing}
                barcodeScannerSettings={{
                  // EAN-13, EAN-8, UPC-A, UPC-E (+ Code 128 for shipping labels).
                  barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128"],
                }}
                onMountError={() => {
                  setPermissionMessage(
                    language === "en"
                      ? "The camera could not start. Check the browser's camera permission, or type the barcode below."
                      : "ক্যামেরা চালু হয়নি। ব্রাউজারের ক্যামেরা অনুমতি দেখুন, অথবা নিচে বারকোড লিখুন।",
                  );
                }}
                onBarcodeScanned={
                  notFoundCode || halalBlockedCode
                    ? undefined
                    : handleBarcodeScanned
                }
              />
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <View
                  style={{
                    width: "76%",
                    height: 96,
                    borderWidth: 2,
                    borderColor: palette.amber,
                    borderRadius: 16,
                    backgroundColor: "rgba(255,255,255,0.04)",
                  }}
                />
                <AppText
                  weight="semibold"
                  style={{
                    position: "absolute",
                    bottom: 17,
                    color: palette.cameraText,
                    fontSize: 12,
                  }}
                >
                  {permissionMessage
                    ? permissionMessage
                    : language === "en"
                      ? "Place barcode within the frame"
                      : "বারকোডটি ফ্রেমের ভেতরে রাখুন"}
                </AppText>
              </View>
              <ScanFrame />
              {Platform.OS === "web" ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    language === "en" ? "Switch camera" : "ক্যামেরা বদলান"
                  }
                  onPress={() =>
                    setFacing((current) =>
                      current === "back" ? "front" : "back",
                    )
                  }
                  style={({ pressed }) => ({
                    position: "absolute",
                    top: 10,
                    right: 10,
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "rgba(24,38,29,0.7)",
                    opacity: pressed ? 0.75 : 1,
                  })}
                >
                  <MaterialCommunityIcons
                    name="camera-flip-outline"
                    size={21}
                    color={palette.cameraText}
                  />
                </Pressable>
              ) : null}
            </View>
          ) : (
            <Card
              style={{
                alignItems: "center",
                paddingVertical: 22,
                backgroundColor: palette.brandMark,
              }}
            >
              <View
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: 24,
                  backgroundColor: palette.card,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <MaterialCommunityIcons
                  name="barcode-scan"
                  size={34}
                  color={palette.green}
                />
              </View>
              <AppText
                weight="semibold"
                style={{ fontSize: 15, textAlign: "center" }}
              >
                {!webCameraSupported
                  ? t(language, "cameraUnavailable")
                  : permission?.granted === false
                    ? t(language, "cameraPermission")
                    : t(language, "scannerTitle")}
              </AppText>
              {!webCameraSupported ? (
                <AppText
                  style={{
                    color: palette.muted,
                    fontSize: 12,
                    textAlign: "center",
                    lineHeight: 17,
                  }}
                >
                  {language === "en"
                    ? "Browsers only open the camera on https:// or localhost. Type the barcode below instead."
                    : "ব্রাউজার কেবল https:// বা localhost-এ ক্যামেরা খোলে। নিচে বারকোড লিখুন।"}
                </AppText>
              ) : permission?.granted !== true ? (
                <PrimaryButton
                  title={
                    language === "en" ? "Allow camera" : "ক্যামেরার অনুমতি দিন"
                  }
                  icon="camera-outline"
                  onPress={async () => {
                    setPermissionMessage("");
                    try {
                      const result = await requestPermission();
                      if (!result.granted)
                        setPermissionMessage(
                          language === "en"
                            ? "Camera access was not granted. Allow it in the browser's site settings, or type the barcode below."
                            : "ক্যামেরার অনুমতি মেলেনি। ব্রাউজারের সাইট সেটিংসে অনুমতি দিন, অথবা নিচে বারকোড লিখুন।",
                        );
                    } catch {
                      setPermissionMessage(
                        language === "en"
                          ? "This browser could not open a camera. Type the barcode below."
                          : "এই ব্রাউজার ক্যামেরা খুলতে পারেনি। নিচে বারকোড লিখুন।",
                      );
                    }
                  }}
                  style={{ alignSelf: "stretch" }}
                />
              ) : null}
              {permissionMessage ? (
                <AppText
                  style={{
                    color: palette.clay,
                    fontSize: 12,
                    textAlign: "center",
                  }}
                >
                  {permissionMessage}
                </AppText>
              ) : null}
            </Card>
          )}

          <Card style={{ gap: 10 }}>
            <AppText weight="semibold" style={{ fontSize: 13 }}>
              {t(language, "enterBarcode")}
            </AppText>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput
                value={barcode}
                onChangeText={(value) => {
                  setBarcode(value);
                  setNotFoundCode("");
                  setHalalBlockedCode("");
                  setInputMessage("");
                }}
                placeholder={t(language, "barcodePlaceholder")}
                placeholderTextColor={palette.muted}
                keyboardType="number-pad"
                onSubmitEditing={() => openCode(barcode)}
                accessibilityLabel={t(language, "enterBarcode")}
                accessibilityHint={
                  language === "en"
                    ? "Enter digits from a product barcode"
                    : "পণ্যের বারকোডের অঙ্ক লিখুন"
                }
                style={{
                  flex: 1,
                  minHeight: 48,
                  borderRadius: 13,
                  backgroundColor: palette.paper,
                  borderWidth: 1,
                  borderColor: inputMessage ? palette.clay : palette.line,
                  paddingHorizontal: 13,
                  color: palette.ink,
                  fontFamily: fontFamily(language),
                  fontSize: 13,
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(language, "findProduct")}
                accessibilityHint={
                  language === "en"
                    ? "Search the catalog"
                    : "ক্যাটালগে খুঁজুন"
                }
                onPress={() => openCode(barcode)}
                style={({ pressed }) => ({
                  minHeight: 48,
                  paddingHorizontal: 15,
                  borderRadius: 13,
                  backgroundColor: palette.green,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.82 : 1,
                })}
              >
                <AppText
                  weight="semibold"
                  style={{ color: palette.white, fontSize: 12 }}
                >
                  {t(language, "findProduct")}
                </AppText>
              </Pressable>
            </View>
            {inputMessage ? (
              <AppText
                accessibilityLiveRegion="polite"
                style={{ color: palette.clay, fontSize: 12, lineHeight: 16 }}
              >
                {inputMessage}
              </AppText>
            ) : null}
          </Card>

          {notFoundCode ? (
            <Card
              style={{
                borderColor: palette.line,
                backgroundColor: palette.claySoft,
              }}
            >
              <Pill tone="clay">{t(language, "unknownBarcode")}</Pill>
              <AppText weight="semibold" style={{ fontSize: 15 }}>
                {notFoundCode}
              </AppText>
              <AppText
                style={{ color: palette.muted, fontSize: 12, lineHeight: 18 }}
              >
                {t(language, "unknownBarcodeBody")}
              </AppText>
              <PrimaryButton
                title={t(language, "sendForReview")}
                icon="camera-plus-outline"
                onPress={openContribution}
              />
              <SecondaryButton
                title={
                  language === "en"
                    ? "Try another barcode"
                    : "অন্য বারকোড চেষ্টা করুন"
                }
                icon="refresh"
                onPress={() => {
                  setBarcode("");
                  setNotFoundCode("");
                }}
              />
            </Card>
          ) : null}

          {halalBlockedCode ? (
            <Card
              style={{
                borderColor: palette.line,
                backgroundColor: palette.amberSoft,
                gap: 9,
              }}
            >
              <Pill tone="amber">{t(language, "halalBlockedTitle")}</Pill>
              <AppText weight="semibold" style={{ fontSize: 15 }}>
                {halalBlockedCode}
              </AppText>
              <AppText
                style={{ color: palette.muted, fontSize: 12, lineHeight: 18 }}
              >
                {t(language, "halalBlockedBody")}
              </AppText>
              <SecondaryButton
                title={t(language, "turnOffHalalMode")}
                icon="shield-off-outline"
                onPress={() => router.push("/(tabs)/more")}
              />
            </Card>
          ) : null}

          <View style={{ gap: 10 }}>
            <AppText weight="semibold" style={{ fontSize: 14 }}>
              {t(language, "chooseDemo")}
            </AppText>
            <Card style={{ paddingHorizontal: 13, paddingVertical: 2, gap: 0 }}>
              {filterProductsByHalal(products, halalMode).length ? (
                filterProductsByHalal(products, halalMode).map(
                  (product, index) => (
                    <View key={product.id}>
                      {index ? (
                        <View
                          style={{ height: 1, backgroundColor: palette.line }}
                        />
                      ) : null}
                      <ProductRow
                        product={product}
                        onPress={() => openCode(product.barcode)}
                        aside={
                          <MaterialCommunityIcons
                            name="chevron-right"
                            size={19}
                            color={palette.muted}
                          />
                        }
                      />
                    </View>
                  ),
                )
              ) : (
                <View
                  style={{ alignItems: "center", paddingVertical: 22, gap: 7 }}
                >
                  <MaterialCommunityIcons
                    name="shield-off-outline"
                    size={25}
                    color={palette.muted}
                  />
                  <AppText weight="semibold" style={{ fontSize: 12 }}>
                    {t(language, "halalEmptyTitle")}
                  </AppText>
                  <AppText
                    style={{
                      color: palette.muted,
                      fontSize: 12,
                      textAlign: "center",
                    }}
                  >
                    {t(language, "halalEmptyBody")}
                  </AppText>
                </View>
              )}
            </Card>
          </View>
          <DemoNotice>
            {language === "en"
              ? "This scanner matches the NutriScan catalog. An unmatched code is not a safety judgment: add the product so others can see it."
              : "এই স্ক্যানার নিউট্রিস্ক্যান ক্যাটালগে খোঁজে। কোড না মিললে তা নিরাপত্তা সম্পর্কে কিছু বলে না: পণ্যটি যোগ করুন যাতে অন্যরা দেখতে পায়।"}
          </DemoNotice>
        </>

    </Screen>
  );
}

/** Viewfinder frame: corner brackets and a soft scrim, drawn over the camera. */
function ScanFrame() {
  const palette = usePalette();
  const corners = [
    { top: 14, left: 14, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 14 },
    { top: 14, right: 14, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 14 },
    { bottom: 14, left: 14, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 14 },
    { bottom: 14, right: 14, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 14 },
  ] as const;
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}>
      {corners.map((corner, index) => (
        <View
          key={index}
          style={{
            position: "absolute",
            width: 34,
            height: 34,
            borderColor: palette.heroAccent,
            ...corner,
          }}
        />
      ))}
      <View
        style={{
          position: "absolute",
          left: 60,
          right: 60,
          top: "52%",
          height: 2,
          borderRadius: 1,
          backgroundColor: "rgba(196,232,106,0.55)",
        }}
      />
    </View>
  );
}
