import React from "react";
import { View, Image, StyleSheet } from "react-native";

// Logos recadrés et normalisés dans mobile-app/assets/payments/ (40 px de haut).
// ratio = largeur / hauteur de chaque PNG (sert à garder les proportions).
const LOGOS = {
  AIRTEL_MONEY: [
    { src: require("../../assets/payments/airtel-money.png"), ratio: 1.05 },
  ],
  MOOV_MONEY: [
    { src: require("../../assets/payments/moov-money.png"), ratio: 1.1 },
  ],
  VISA_MASTERCARD: [
    { src: require("../../assets/payments/visa.png"), ratio: 3.075 },
    { src: require("../../assets/payments/mastercard.png"), ratio: 1.6 },
  ],
};

const LOGO_HEIGHT = 18;

// Pastille blanche : le logo reste lisible aussi sur un chip actif (fond sombre).
export function OperatorLogos({ code }) {
  const logos = LOGOS[code];
  if (!logos) return null;
  return (
    <View style={styles.badge}>
      {logos.map((logo, i) => (
        <Image
          key={i}
          source={logo.src}
          style={{ height: LOGO_HEIGHT, aspectRatio: logo.ratio }}
          resizeMode="contain"
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#fff",
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 3,
  },
});
