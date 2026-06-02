import { Feather } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import { ActivityIndicator, Image, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppBackground, PrimaryButton, SecondaryButton } from "@/components/PremiumUI";
import { useCollection } from "@/context/CollectionContext";
import { useJournal } from "@/context/JournalContext";
import { useProfile } from "@/context/ProfileContext";
import { useColors } from "@/hooks/useColors";
import { uploadCapturePhoto } from "@/services/capturePhotoStorage";
import { identifyFishImage, type FishIdentifyResult } from "@/services/fishIdentification";

type CameraRef = React.ElementRef<typeof CameraView>;

export default function FishScanScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraRef | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const { entries, recordCapture } = useCollection();
  const { addCatch } = useJournal();
  const { profile, updateProfile } = useProfile();
  const [torch, setTorch] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoStoragePath, setPhotoStoragePath] = useState<string | null>(null);
  const [result, setResult] = useState<FishIdentifyResult | null>(null);
  const [journalSaved, setJournalSaved] = useState(false);
  const [error, setError] = useState("");

  const topPad = Platform.OS === "web" ? 28 : insets.top;

  const capture = async () => {
    if (!cameraRef.current || capturing || analyzing) return;
    setCapturing(true);
    setResult(null);
    setJournalSaved(false);
    setError("");
    try {
      const photo = await cameraRef.current.takePictureAsync({ base64: true, quality: 0.62, skipProcessing: false });
      if (!photo?.base64) {
        setError("Scan impossible. La camera n'a pas retourne d'image analysable.");
        return;
      }

      setPhotoUri(photo.uri);
      setPhotoStoragePath(null);
      setAnalyzing(true);
      const identification = await identifyFishImage({
        imageBase64: photo.base64,
        knownUserSpeciesKeys: entries.map((entry) => entry.speciesKey),
      });
      let remotePhotoPath: string | null = null;

      if (identification.identified && identification.speciesKey && identification.scientificName && identification.displayName && identification.rarityTier) {
        const capturedAt = new Date().toISOString();
        const uploadedPhoto = await uploadCapturePhoto(profile, {
          base64: photo.base64,
          localUri: photo.uri,
          contentType: "image/jpeg",
          extension: "jpg",
          capturedAt,
        });
        remotePhotoPath = uploadedPhoto.ok ? uploadedPhoto.storagePath : null;
        setPhotoStoragePath(remotePhotoPath);
        await recordCapture({
          speciesKey: identification.speciesKey,
          scientificName: identification.scientificName,
          displayName: identification.displayName,
          rarityTier: identification.rarityTier,
          lengthCm: identification.estimatedLengthCm,
          weightKg: identification.estimatedWeightKg,
          scanConfidence: identification.confidence,
          photoUri: remotePhotoPath ?? photo.uri,
          capturedAt,
          sourceLineage: identification.sourceLineage,
        });
      }

      setResult(identification);
      void Haptics.notificationAsync(identification.identified ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
    } catch {
      setError("Impossible de scanner ce poisson pour le moment.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setCapturing(false);
      setAnalyzing(false);
    }
  };

  const addResultToJournal = async () => {
    if (!result?.identified) return;
    const speciesValue = result.speciesKey ?? result.displayName ?? result.scientificName ?? "poisson";
    await addCatch({
      species: speciesValue,
      lengthCm: result.estimatedLengthCm,
      weightKg: result.estimatedWeightKg,
      lure: "",
      lureColor: "",
      technique: "Scan BitePilot",
      locationName: profile.locationName,
      notes: result.description ?? "",
      scoreAtTime: null,
      photoUri,
      photoStoragePath,
      speciesKey: result.speciesKey,
      scientificName: result.scientificName,
      displayName: result.displayName,
      rarityTier: result.rarityTier,
      scanConfidence: result.confidence,
      scanProvider: "bitepilot-integrated-scan",
      identificationSourceLineage: result.sourceLineage,
    });
    await updateProfile({ catchCount: profile.catchCount + 1 });
    setJournalSaved(true);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
      <AppBackground style={[styles.center, { padding: 24 }]}>
        <Feather name="camera" size={38} color={colors.primary} />
        <Text style={[styles.permissionTitle, { color: colors.foreground }]}>Camera requise</Text>
        <Text style={[styles.permissionText, { color: colors.mutedForeground }]}>
          Autorisez la camera pour scanner une capture directement dans BitePilot.
        </Text>
        <PrimaryButton label="Autoriser" icon="camera" onPress={requestPermission} style={styles.permissionButton} />
        <SecondaryButton label="Fermer" onPress={() => router.back()} style={styles.permissionButton} />
      </AppBackground>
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
          {result.identified ? (
            <TouchableOpacity
              activeOpacity={0.84}
              onPress={() => void addResultToJournal()}
              disabled={journalSaved}
              style={[styles.journalButton, journalSaved && styles.journalButtonSaved]}
            >
              <Feather name={journalSaved ? "check-circle" : "book"} size={16} color="#06111D" />
              <Text style={styles.journalButtonText}>{journalSaved ? "Ajoute au journal" : "Ajouter au journal"}</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              activeOpacity={0.84}
              onPress={() => router.push('/scan-unknown')}
              style={styles.journalButton}
            >
              <Feather name="help-circle" size={16} color="#06111D" />
              <Text style={styles.journalButtonText}>Aide cadrage</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : null}
      {error ? (
        <View style={styles.errorCard}>
          <Feather name="alert-circle" size={16} color="#FF4D55" />
          <Text style={styles.errorText}>{error}</Text>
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
  permissionButton: { alignSelf: "stretch" },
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
  errorCard: { position: "absolute", left: 18, right: 18, bottom: 126, borderRadius: 16, backgroundColor: "rgba(80,14,22,0.92)", padding: 13, flexDirection: "row", alignItems: "flex-start", gap: 9 },
  errorText: { flex: 1, color: "#fff", fontSize: 12, lineHeight: 17, fontFamily: "Inter_700Bold" },
  journalButton: {
    marginTop: 8,
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: "#28E6D2",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  journalButtonSaved: { backgroundColor: "#23D18B" },
  journalButtonText: { color: "#06111D", fontSize: 14, fontFamily: "Inter_900Black" },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: 28, alignItems: "center", gap: 10 },
  captureButton: { width: 78, height: 78, borderRadius: 39, backgroundColor: "rgba(255,255,255,0.22)", alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "#fff" },
  captureButtonDisabled: { opacity: 0.45 },
  captureInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: "#fff" },
  hint: { color: "rgba(255,255,255,0.82)", fontSize: 13, fontFamily: "Inter_600SemiBold" },
});
