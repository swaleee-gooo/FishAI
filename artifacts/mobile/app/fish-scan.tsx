import { Feather } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useCollection } from "@/context/CollectionContext";
import { useColors } from "@/hooks/useColors";
import { identifyFishImage, type FishIdentifyResult } from "@/services/fishIdentification";

type CameraRef = React.ElementRef<typeof CameraView>;

export default function FishScanScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraRef | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const { entries, recordCapture } = useCollection();
  const [torch, setTorch] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [result, setResult] = useState<FishIdentifyResult | null>(null);

  const topPad = Platform.OS === "web" ? 28 : insets.top;

  const capture = async () => {
    if (!cameraRef.current || capturing || analyzing) return;
    setCapturing(true);
    setResult(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({ base64: true, quality: 0.62, skipProcessing: false });
      if (!photo?.base64) {
        Alert.alert("Scan impossible", "La camera n'a pas retourne d'image analysable.");
        return;
      }

      setPhotoUri(photo.uri);
      setAnalyzing(true);
      const identification = await identifyFishImage({
        imageBase64: photo.base64,
        knownUserSpeciesKeys: entries.map((entry) => entry.speciesKey),
      });

      if (identification.identified && identification.speciesKey && identification.scientificName && identification.displayName && identification.rarityTier) {
        await recordCapture({
          speciesKey: identification.speciesKey,
          scientificName: identification.scientificName,
          displayName: identification.displayName,
          rarityTier: identification.rarityTier,
          lengthCm: identification.estimatedLengthCm,
          weightKg: identification.estimatedWeightKg,
          scanConfidence: identification.confidence,
          photoUri: photo.uri,
          capturedAt: new Date().toISOString(),
          sourceLineage: identification.sourceLineage,
        });
      }

      setResult(identification);
      void Haptics.notificationAsync(identification.identified ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
    } catch {
      Alert.alert("Erreur", "Impossible de scanner ce poisson pour le moment.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setCapturing(false);
      setAnalyzing(false);
    }
  };

  if (!permission) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background, padding: 24 }]}>
        <Feather name="camera" size={38} color={colors.primary} />
        <Text style={[styles.permissionTitle, { color: colors.foreground }]}>Camera requise</Text>
        <Text style={[styles.permissionText, { color: colors.mutedForeground }]}>
          Autorisez la camera pour scanner une capture directement dans BitePilot.
        </Text>
        <TouchableOpacity style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={requestPermission}>
          <Text style={[styles.primaryButtonText, { color: colors.primaryForeground }]}>Autoriser</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.back()} style={styles.secondaryButton}>
          <Text style={[styles.secondaryButtonText, { color: colors.mutedForeground }]}>Fermer</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFillObject} facing="back" enableTorch={torch} />
      <View style={[styles.topBar, { paddingTop: topPad + 10 }]}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
          <Feather name="x" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>Scan poisson</Text>
        <TouchableOpacity style={styles.iconButton} onPress={() => setTorch((value) => !value)}>
          <Feather name={torch ? "zap-off" : "zap"} size={20} color="#fff" />
        </TouchableOpacity>
      </View>
      <View style={styles.scanFrame}>
        <View style={styles.cornerTopLeft} />
        <View style={styles.cornerTopRight} />
        <View style={styles.cornerBottomLeft} />
        <View style={styles.cornerBottomRight} />
      </View>
      {photoUri ? <Image source={{ uri: photoUri }} style={styles.preview} /> : null}
      {result ? (
        <View style={styles.resultCard}>
          <Text style={styles.resultEyebrow}>{result.isNewForUser ? "Nouvelle espece" : "Deja capture"}</Text>
          <Text style={styles.resultName}>{result.displayName ?? "Poisson non confirme"}</Text>
          <Text style={styles.resultMeta}>
            {result.rarityTier ? `Rarete ${result.rarityTier}` : "Aucune rarete sans identification fiable"} | Confiance {result.confidence}
          </Text>
          {result.description ? <Text style={styles.resultDescription}>{result.description}</Text> : null}
        </View>
      ) : null}
      <View style={styles.bottomBar}>
        {analyzing ? <ActivityIndicator color="#fff" /> : null}
        <TouchableOpacity style={[styles.captureButton, (capturing || analyzing) && styles.captureButtonDisabled]} onPress={capture} disabled={capturing || analyzing}>
          <View style={styles.captureInner} />
        </TouchableOpacity>
        <Text style={styles.hint}>{analyzing ? "Analyse en cours..." : "Cadrez le poisson, puis scannez"}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#050A12" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
  permissionTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  permissionText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  primaryButton: { borderRadius: 16, paddingHorizontal: 22, paddingVertical: 12 },
  primaryButtonText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  secondaryButton: { padding: 10 },
  secondaryButtonText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  topBar: { position: "absolute", left: 16, right: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  iconButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: "rgba(7,12,23,0.62)", alignItems: "center", justifyContent: "center" },
  title: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
  scanFrame: { position: "absolute", left: 42, right: 42, top: 190, height: 260 },
  cornerTopLeft: { position: "absolute", left: 0, top: 0, width: 46, height: 46, borderLeftWidth: 4, borderTopWidth: 4, borderColor: "#2EF2E6", borderTopLeftRadius: 18 },
  cornerTopRight: { position: "absolute", right: 0, top: 0, width: 46, height: 46, borderRightWidth: 4, borderTopWidth: 4, borderColor: "#2EF2E6", borderTopRightRadius: 18 },
  cornerBottomLeft: { position: "absolute", left: 0, bottom: 0, width: 46, height: 46, borderLeftWidth: 4, borderBottomWidth: 4, borderColor: "#2EF2E6", borderBottomLeftRadius: 18 },
  cornerBottomRight: { position: "absolute", right: 0, bottom: 0, width: 46, height: 46, borderRightWidth: 4, borderBottomWidth: 4, borderColor: "#2EF2E6", borderBottomRightRadius: 18 },
  preview: { position: "absolute", right: 18, bottom: 172, width: 82, height: 112, borderRadius: 14, borderWidth: 2, borderColor: "#fff" },
  resultCard: { position: "absolute", left: 18, right: 18, bottom: 114, borderRadius: 18, backgroundColor: "rgba(11,18,32,0.92)", padding: 16, gap: 5 },
  resultEyebrow: { color: "#2EF2E6", fontSize: 12, fontFamily: "Inter_700Bold" },
  resultName: { color: "#fff", fontSize: 22, fontFamily: "Inter_700Bold" },
  resultMeta: { color: "rgba(255,255,255,0.78)", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  resultDescription: { color: "rgba(255,255,255,0.7)", fontSize: 12, lineHeight: 17, fontFamily: "Inter_400Regular" },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: 28, alignItems: "center", gap: 10 },
  captureButton: { width: 78, height: 78, borderRadius: 39, backgroundColor: "rgba(255,255,255,0.22)", alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "#fff" },
  captureButtonDisabled: { opacity: 0.45 },
  captureInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: "#fff" },
  hint: { color: "rgba(255,255,255,0.82)", fontSize: 13, fontFamily: "Inter_600SemiBold" },
});
