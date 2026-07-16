import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import React, { useState } from "react";
import {
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/providers/auth";

const NAVY = "#1F2F55";
const ACTIVE_BG = "rgba(231,236,255,0.14)";
const INACTIVE_TEXT = "#E7ECFF";
const ACTIVE_TEXT = "#FFFFFF";

export function CompanySwitch() {
  const { activeCompany, allowedCompanies, switchCompany } = useAuth();
  const insets = useSafeAreaInsets();

  if (__DEV__) {
    console.log("[CompanySwitch] render", {
      activeCompany,
      allowedCount: allowedCompanies.length,
      allowedCompanies,
    });
  }
  const [modalOpen, setModalOpen] = useState(false);
  const [switching, setSwitching] = useState(false);

  const handleSwitchCompany = async (companyId: number) => {
    if (companyId === activeCompany?.Id) {
      setModalOpen(false);
      return;
    }

    setSwitching(true);
    try {
      await switchCompany(companyId);
      setModalOpen(false);
    } finally {
      setSwitching(false);
    }
  };

  if (!activeCompany) {
    return null;
  }

  const canSwitch = allowedCompanies.length > 1;

  return (
    <>
      <Pressable
        onPress={() => canSwitch && setModalOpen(true)}
        disabled={!canSwitch}
        style={[styles.companyButton, !canSwitch && styles.companyButtonStatic]}
        accessibilityRole="button"
        accessibilityLabel={`Şirket: ${activeCompany.Name}`}
        accessibilityState={{ disabled: !canSwitch }}
      >
        <MaterialIcons name="business" size={20} color={INACTIVE_TEXT} />
        <Text style={styles.companyButtonText} numberOfLines={1}>
          {activeCompany.Name}
        </Text>
        {canSwitch ? (
          <MaterialIcons name="expand-more" size={20} color={INACTIVE_TEXT} />
        ) : null}
      </Pressable>

      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'}
        onRequestClose={() => !switching && setModalOpen(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => !switching && setModalOpen(false)}
        >
          <View style={[styles.modalContent, { paddingTop: insets.top }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Şirket Seçin</Text>
              <Pressable
                onPress={() => !switching && setModalOpen(false)}
                disabled={switching}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
              >
                <MaterialIcons name="close" size={24} color={INACTIVE_TEXT} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalList}>
              {allowedCompanies.map((company) => {
                const isActive = company.Id === activeCompany.Id;
                return (
                  <Pressable
                    key={company.Id}
                    onPress={() => handleSwitchCompany(company.Id)}
                    disabled={switching}
                    style={[
                      styles.companyItem,
                      isActive && styles.companyItemActive,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: isActive,
                      disabled: switching,
                    }}
                    accessibilityLabel={company.Name}
                  >
                    <View style={styles.companyItemContent}>
                      <MaterialIcons
                        name={
                          isActive
                            ? "radio-button-checked"
                            : "radio-button-unchecked"
                        }
                        size={24}
                        color={isActive ? ACTIVE_TEXT : INACTIVE_TEXT}
                      />
                      <Text
                        style={[
                          styles.companyItemText,
                          isActive && styles.companyItemTextActive,
                        ]}
                      >
                        {company.Name}
                      </Text>
                    </View>
                    {switching && isActive && (
                      <MaterialIcons
                        name="sync"
                        size={20}
                        color={ACTIVE_TEXT}
                      />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  companyButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    backgroundColor: "rgba(231,236,255,0.08)",
    marginTop: 10,
    marginBottom: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(231,236,255,0.14)",
  },
  companyButtonStatic: {
    opacity: 0.92,
  },
  companyButtonText: {
    flex: 1,
    color: INACTIVE_TEXT,
    fontSize: 14,
    fontWeight: "500",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: NAVY,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  modalTitle: {
    color: ACTIVE_TEXT,
    fontSize: 18,
    fontWeight: "600",
  },
  modalList: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  companyItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 16,
    marginVertical: 4,
    borderRadius: 8,
  },
  companyItemActive: {
    backgroundColor: ACTIVE_BG,
  },
  companyItemContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  companyItemText: {
    flex: 1,
    color: INACTIVE_TEXT,
    fontSize: 15,
  },
  companyItemTextActive: {
    color: ACTIVE_TEXT,
    fontWeight: "600",
  },
});
