import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function Welcome() {
  const router = useRouter();
  const [showRest, setShowRest] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowRest(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.container} >
      <Image
        source={require("../../assets/logo.png")}
        style={{ width: 150, height: 150 }}
        resizeMode="contain"
      />
      <Text style={styles.title}>SAHLA</Text>

      {showRest && (
        <>
          <Text style={styles.subtitle}>
            Welcome to SAHLA where everything becomes easier
          </Text>

          <Text style={styles.question}>Are you?</Text>

          <View style={styles.buttonsContainer}>
            <TouchableOpacity
              style={styles.button}
              onPress={() => router.push("/client/clientLog")}
            >
              <Text style={styles.buttonText}>CLIENT</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.button}
              onPress={() => router.push("/tasker/taskLog")}
            >
              <Text style={styles.buttonText}>TASKER</Text>
            </TouchableOpacity>
          </View>

          {/* Divider */}
          <View style={styles.dividerContainer}>
            <View style={styles.divider} />
            <Text style={styles.orText}>OR YOU CAN USE</Text>
            <View style={styles.divider} />
          </View>

          {/* Google */}
          <TouchableOpacity style={styles.googleBtn} onPress={() => router.push("/google/googlelog")}>
            <Image
              source={require("../../assets/google.png")}
              style={{ width: 25, height: 25 }}
            />
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#064E3B",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  title: {
    color: "#fff",
    fontSize: 32,
    fontWeight: "bold",
    marginTop: 1,
    marginBottom: 50,
  },
  subtitle: {
    color: "#ccc",
    textAlign: "center",
    marginTop: 8,
  },
  question: {
    color: "#fff",
    marginTop: 30,
    fontWeight: "600",
  },
  buttonsContainer: {
    flexDirection: "row",
    marginTop: 20,
    gap: 15,
  },
  button: {
    backgroundColor: "#D1A700",
    borderRadius: 25,
    paddingVertical: 10,
    paddingHorizontal: 25,
  },
  buttonText: {
    color: "#fff",
    fontWeight: "bold",
  },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 40,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: "#fff",
    opacity: 0.4,
  },
  orText: {
    color: "#fff",
    fontSize: 12,
    marginHorizontal: 8,
  },
  googleBtn: {
    alignItems: "center",
    marginTop: 20,
  },
});
