import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { DrawerContentScrollView, DrawerItem } from "@react-navigation/drawer";
import { Drawer } from "expo-router/drawer";
import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CompanySwitch } from "@/components/CompanySwitch";
import { useAuth } from "@/providers/auth";

const NAVY = "#1F2F55";
const ACTIVE_BG = "rgba(231,236,255,0.14)";
const ACTIVE_TEXT = "#FFFFFF";
const INACTIVE_TEXT = "#E7ECFF";

const MEDIKAL_ROUTES = new Set([
  "medikal-hastane",
  "medikal-hastane-bolgesi",
  "medikal-doktorlar",
  "medikal-urun-grubu",
  "medikal-urun-tipi",
  "medikal-urun-tanimi",
]);

const MEDIKAL_SUBITEMS = [
  { route: "medikal-hastane", label: "Hastane", icon: "business" as const },
  {
    route: "medikal-hastane-bolgesi",
    label: "Hastane Bölgesi",
    icon: "apartment" as const,
  },
  {
    route: "medikal-doktorlar",
    label: "Doktorlar",
    icon: "show-chart" as const,
  },
  {
    route: "medikal-urun-grubu",
    label: "Medikal Ürün Grubu",
    icon: "folder" as const,
  },
  {
    route: "medikal-urun-tipi",
    label: "Medikal Ürün Tipi",
    icon: "folder" as const,
  },
  {
    route: "medikal-urun-tanimi",
    label: "Medikal Ürün Tanımı",
    icon: "folder" as const,
  },
];

const TEMEL_TANIMLAR_ROUTES = new Set([
  "temel-tanimlar-personel",
  "temel-tanimlar-marka",
]);

const TEMEL_TANIMLAR_SUBITEMS = [
  {
    route: "temel-tanimlar-personel",
    label: "Personel",
    icon: "people" as const,
  },
  { route: "temel-tanimlar-marka", label: "Marka", icon: "sell" as const },
];

const BASE_WAYBILL_ROUTES = new Set(["base-sales", "base-purchase"]);

const BASE_WAYBILL_SUBITEMS = [
  {
    route: "base-sales",
    label: "MENU.base_sales",
    icon: "point-of-sale" as const,
  },
  {
    route: "base-purchase",
    label: "MENU.base_purchase",
    icon: "shopping-cart" as const,
  },
];

const FIZIKSEL_TANIMLAR_ROUTES = new Set([
  "fiziksel-birim-tanimlari",
  "fiziksel-durum-tanimlari",
  "fiziksel-stok-kartlari",
  "fiziksel-stok-gruplari",
  "fiziksel-nakliye-tipleri",
]);

const FIZIKSEL_TANIMLAR_SUBITEMS = [
  {
    route: "fiziksel-birim-tanimlari",
    label: "Birim Tanımları",
    icon: "analytics" as const,
  },
  {
    route: "fiziksel-durum-tanimlari",
    label: "Durum Tanımları",
    icon: "link" as const,
  },
  {
    route: "fiziksel-stok-kartlari",
    label: "Stok Kartları",
    icon: "article" as const,
  },
  {
    route: "fiziksel-stok-gruplari",
    label: "Stok Grupları",
    icon: "copy-all" as const,
  },
  {
    route: "fiziksel-nakliye-tipleri",
    label: "Nakliye Tipleri",
    icon: "view-column" as const,
  },
];

const TICARI_TANIMLAR_ROUTES = new Set([
  "ticari-firmalar",
  "ticari-firma-gruplari",
  "ticari-fiyat-listeleri",
  "ticari-odeme-tipleri",
]);

const TICARI_TANIMLAR_SUBITEMS = [
  { route: "ticari-firmalar", label: "Firmalar", icon: "inventory-2" as const },
  {
    route: "ticari-firma-gruplari",
    label: "Firma Grupları",
    icon: "inventory-2" as const,
  },
  {
    route: "ticari-fiyat-listeleri",
    label: "Fiyat Listeleri",
    icon: "attach-money" as const,
  },
  {
    route: "ticari-odeme-tipleri",
    label: "Ödeme Tipleri",
    icon: "credit-card" as const,
  },
];

const GOSTERGE_PANELI_TANIM_ROUTES = new Set([
  "gosterge-panelleri",
  "gosterge-arac-kutulari",
]);

const GOSTERGE_PANELI_TANIM_SUBITEMS = [
  {
    route: "gosterge-panelleri",
    label: "Gösterge Panelleri",
    icon: "layers" as const,
  },
  {
    route: "gosterge-arac-kutulari",
    label: "Araç Kutuları",
    icon: "layers" as const,
  },
];

function CustomDrawerContent(props: any) {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();

  const activeRouteName: string | undefined =
    props?.state?.routes?.[props?.state?.index ?? 0]?.name;
  const isActive = (routeName: string) => activeRouteName === routeName;

  const medikalSectionActive =
    activeRouteName != null && MEDIKAL_ROUTES.has(activeRouteName);

  const [medikalExpanded, setMedikalExpanded] =
    React.useState(medikalSectionActive);

  const temelTanimlarSectionActive =
    activeRouteName != null && TEMEL_TANIMLAR_ROUTES.has(activeRouteName);

  const [temelTanimlarExpanded, setTemelTanimlarExpanded] = React.useState(
    temelTanimlarSectionActive,
  );

  const baseWaybillSectionActive =
    activeRouteName != null && BASE_WAYBILL_ROUTES.has(activeRouteName);

  const [baseWaybillExpanded, setBaseWaybillExpanded] = React.useState(
    baseWaybillSectionActive,
  );

  const fizikselTanimlarSectionActive =
    activeRouteName != null && FIZIKSEL_TANIMLAR_ROUTES.has(activeRouteName);

  const [fizikselTanimlarExpanded, setFizikselTanimlarExpanded] =
    React.useState(fizikselTanimlarSectionActive);

  const ticariTanimlarSectionActive =
    activeRouteName != null && TICARI_TANIMLAR_ROUTES.has(activeRouteName);

  const [ticariTanimlarExpanded, setTicariTanimlarExpanded] = React.useState(
    ticariTanimlarSectionActive,
  );

  const gostergePaneliTanimSectionActive =
    activeRouteName != null &&
    GOSTERGE_PANELI_TANIM_ROUTES.has(activeRouteName);

  const [gostergePaneliTanimExpanded, setGostergePaneliTanimExpanded] =
    React.useState(gostergePaneliTanimSectionActive);

  React.useEffect(() => {
    if (activeRouteName && MEDIKAL_ROUTES.has(activeRouteName)) {
      setMedikalExpanded(true);
    } else if (activeRouteName && !MEDIKAL_ROUTES.has(activeRouteName)) {
      setMedikalExpanded(false);
    }
  }, [activeRouteName]);

  React.useEffect(() => {
    if (activeRouteName && TEMEL_TANIMLAR_ROUTES.has(activeRouteName)) {
      setTemelTanimlarExpanded(true);
    } else if (activeRouteName && !TEMEL_TANIMLAR_ROUTES.has(activeRouteName)) {
      setTemelTanimlarExpanded(false);
    }
  }, [activeRouteName]);

  React.useEffect(() => {
    if (activeRouteName && BASE_WAYBILL_ROUTES.has(activeRouteName)) {
      setBaseWaybillExpanded(true);
    } else if (activeRouteName && !BASE_WAYBILL_ROUTES.has(activeRouteName)) {
      setBaseWaybillExpanded(false);
    }
  }, [activeRouteName]);

  React.useEffect(() => {
    if (activeRouteName && FIZIKSEL_TANIMLAR_ROUTES.has(activeRouteName)) {
      setFizikselTanimlarExpanded(true);
    } else if (
      activeRouteName &&
      !FIZIKSEL_TANIMLAR_ROUTES.has(activeRouteName)
    ) {
      setFizikselTanimlarExpanded(false);
    }
  }, [activeRouteName]);

  React.useEffect(() => {
    if (activeRouteName && TICARI_TANIMLAR_ROUTES.has(activeRouteName)) {
      setTicariTanimlarExpanded(true);
    } else if (
      activeRouteName &&
      !TICARI_TANIMLAR_ROUTES.has(activeRouteName)
    ) {
      setTicariTanimlarExpanded(false);
    }
  }, [activeRouteName]);

  React.useEffect(() => {
    if (activeRouteName && GOSTERGE_PANELI_TANIM_ROUTES.has(activeRouteName)) {
      setGostergePaneliTanimExpanded(true);
    } else if (
      activeRouteName &&
      !GOSTERGE_PANELI_TANIM_ROUTES.has(activeRouteName)
    ) {
      setGostergePaneliTanimExpanded(false);
    }
  }, [activeRouteName]);

  return (
    <View style={[styles.drawerRoot, { paddingTop: insets.top }]}>
      <DrawerContentScrollView
        {...props}
        contentContainerStyle={styles.scrollContent}
        style={{ backgroundColor: NAVY }}
      >
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <Image
              source={require("@/assets/images/turksoy-medikal-logo.png")}
              style={styles.appLogo}
            />
            <Pressable
              onPress={() => {
                void logout();
              }}
              style={styles.logoutBtn}
              accessibilityRole="button"
              accessibilityLabel="Çıkış yap"
            >
              <MaterialIcons name="logout" size={20} color={INACTIVE_TEXT} />
            </Pressable>
          </View>
          <View style={styles.profile}>
            <Text style={styles.profileName}>{user?.UserName ?? "-"}</Text>
            <Text style={styles.profileEmail}>{user?.Email ?? ""}</Text>
            <CompanySwitch />
          </View>
        </View>

        <View style={styles.items}>
          <Text style={styles.sectionTitle}>Medikal Yönetim</Text>
          <DrawerItem
            label="Ameliyat Operasyon"
            focused={isActive("ameliyat-operasyon")}
            activeTintColor={ACTIVE_TEXT}
            inactiveTintColor={INACTIVE_TEXT}
            activeBackgroundColor={ACTIVE_BG}
            labelStyle={[
              styles.itemLabel,
              isActive("ameliyat-operasyon") ? styles.itemLabelActive : null,
            ]}
            icon={({ size, color }) => (
              <MaterialIcons name="timeline" size={size} color={color} />
            )}
            onPress={() => props.navigation.navigate("ameliyat-operasyon")}
          />
          <DrawerItem
            label="Ameliyat Eşleme"
            focused={isActive("ameliyat-esleme")}
            activeTintColor={ACTIVE_TEXT}
            inactiveTintColor={INACTIVE_TEXT}
            activeBackgroundColor={ACTIVE_BG}
            labelStyle={[
              styles.itemLabel,
              isActive("ameliyat-esleme") ? styles.itemLabelActive : null,
            ]}
            icon={({ size, color }) => (
              <MaterialIcons name="sync-alt" size={size} color={color} />
            )}
            onPress={() => props.navigation.navigate("ameliyat-esleme")}
          />
          <DrawerItem
            label="Fatura-Eşleme"
            focused={isActive("fatura-esleme")}
            activeTintColor={ACTIVE_TEXT}
            inactiveTintColor={INACTIVE_TEXT}
            activeBackgroundColor={ACTIVE_BG}
            labelStyle={[
              styles.itemLabel,
              isActive("fatura-esleme") ? styles.itemLabelActive : null,
            ]}
            icon={({ size, color }) => (
              <MaterialIcons name="sync-alt" size={size} color={color} />
            )}
            onPress={() => props.navigation.navigate("fatura-esleme")}
          />
          <DrawerItem
            label="Teslim Formları"
            focused={isActive("teslim-formlari")}
            activeTintColor={ACTIVE_TEXT}
            inactiveTintColor={INACTIVE_TEXT}
            activeBackgroundColor={ACTIVE_BG}
            labelStyle={[
              styles.itemLabel,
              isActive("teslim-formlari") ? styles.itemLabelActive : null,
            ]}
            icon={({ size, color }) => (
              <MaterialIcons name="description" size={size} color={color} />
            )}
            onPress={() => props.navigation.navigate("teslim-formlari")}
          />
          <DrawerItem
            label="Genel Parametreler"
            focused={isActive("genel-parametreler")}
            activeTintColor={ACTIVE_TEXT}
            inactiveTintColor={INACTIVE_TEXT}
            activeBackgroundColor={ACTIVE_BG}
            labelStyle={[
              styles.itemLabel,
              isActive("genel-parametreler") ? styles.itemLabelActive : null,
            ]}
            icon={({ size, color }) => (
              <MaterialIcons name="tag" size={size} color={color} />
            )}
            onPress={() => props.navigation.navigate("genel-parametreler")}
          />
          <View>
            <Pressable
              onPress={() => setMedikalExpanded((e) => !e)}
              style={[
                styles.medikalParent,
                medikalSectionActive ? { backgroundColor: ACTIVE_BG } : null,
              ]}
              accessibilityRole="button"
              accessibilityState={{ expanded: medikalExpanded }}
              accessibilityLabel="Medikal Tanımlar alt menü"
            >
              <MaterialIcons name="tune" size={24} color={INACTIVE_TEXT} />
              <View style={styles.medikalParentLabelWrap}>
                <Text
                  style={[
                    styles.medikalParentLabel,
                    medikalSectionActive ? styles.itemLabelActive : null,
                  ]}
                  numberOfLines={1}
                >
                  Medikal Tanımlar
                </Text>
                <MaterialIcons
                  name={medikalExpanded ? "expand-less" : "expand-more"}
                  size={24}
                  color={INACTIVE_TEXT}
                />
              </View>
            </Pressable>
            {medikalExpanded ? (
              <View style={styles.medikalSubWrap}>
                {MEDIKAL_SUBITEMS.map((it) => {
                  const focused = isActive(it.route);
                  return (
                    <Pressable
                      key={it.route}
                      onPress={() => props.navigation.navigate(it.route)}
                      style={[
                        styles.medikalSubRow,
                        focused ? { backgroundColor: ACTIVE_BG } : null,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={it.label}
                    >
                      <MaterialIcons
                        name={it.icon}
                        size={20}
                        color={focused ? ACTIVE_TEXT : INACTIVE_TEXT}
                        style={styles.medikalSubIcon}
                      />
                      <Text
                        style={[
                          styles.medikalSubLabel,
                          focused ? styles.itemLabelActive : null,
                        ]}
                      >
                        {it.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>

          <View style={styles.sectionSpacer} />

          <Text style={styles.sectionTitle}>Temel Yönetim</Text>
          <View>
            <Pressable
              onPress={() => setTemelTanimlarExpanded((e) => !e)}
              style={[
                styles.medikalParent,
                temelTanimlarSectionActive
                  ? { backgroundColor: ACTIVE_BG }
                  : null,
              ]}
              accessibilityRole="button"
              accessibilityState={{ expanded: temelTanimlarExpanded }}
              accessibilityLabel="Temel Tanımlar alt menü"
            >
              <MaterialIcons name="category" size={24} color={INACTIVE_TEXT} />
              <View style={styles.medikalParentLabelWrap}>
                <Text
                  style={[
                    styles.medikalParentLabel,
                    temelTanimlarSectionActive ? styles.itemLabelActive : null,
                  ]}
                  numberOfLines={1}
                >
                  Temel Tanımlar
                </Text>
                <MaterialIcons
                  name={temelTanimlarExpanded ? "expand-less" : "expand-more"}
                  size={24}
                  color={INACTIVE_TEXT}
                />
              </View>
            </Pressable>
            {temelTanimlarExpanded ? (
              <View style={styles.medikalSubWrap}>
                {TEMEL_TANIMLAR_SUBITEMS.map((it) => {
                  const focused = isActive(it.route);
                  return (
                    <Pressable
                      key={it.route}
                      onPress={() => props.navigation.navigate(it.route)}
                      style={[
                        styles.medikalSubRow,
                        focused ? { backgroundColor: ACTIVE_BG } : null,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={it.label}
                    >
                      <MaterialIcons
                        name={it.icon}
                        size={20}
                        color={focused ? ACTIVE_TEXT : INACTIVE_TEXT}
                        style={styles.medikalSubIcon}
                      />
                      <Text
                        style={[
                          styles.medikalSubLabel,
                          focused ? styles.itemLabelActive : null,
                        ]}
                      >
                        {it.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
          <View>
            <Pressable
              onPress={() => setBaseWaybillExpanded((e) => !e)}
              style={[
                styles.medikalParent,
                baseWaybillSectionActive
                  ? { backgroundColor: ACTIVE_BG }
                  : null,
              ]}
              accessibilityRole="button"
              accessibilityState={{ expanded: baseWaybillExpanded }}
              accessibilityLabel="MENU.base_waybill alt menü"
            >
              <MaterialIcons
                name="local-shipping"
                size={24}
                color={INACTIVE_TEXT}
              />
              <View style={styles.medikalParentLabelWrap}>
                <Text
                  style={[
                    styles.medikalParentLabel,
                    baseWaybillSectionActive ? styles.itemLabelActive : null,
                  ]}
                  numberOfLines={1}
                >
                  MENU.base_waybill
                </Text>
                <MaterialIcons
                  name={baseWaybillExpanded ? "expand-less" : "expand-more"}
                  size={24}
                  color={INACTIVE_TEXT}
                />
              </View>
            </Pressable>
            {baseWaybillExpanded ? (
              <View style={styles.medikalSubWrap}>
                {BASE_WAYBILL_SUBITEMS.map((it) => {
                  const focused = isActive(it.route);
                  return (
                    <Pressable
                      key={it.route}
                      onPress={() => props.navigation.navigate(it.route)}
                      style={[
                        styles.medikalSubRow,
                        focused ? { backgroundColor: ACTIVE_BG } : null,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={it.label}
                    >
                      <MaterialIcons
                        name={it.icon}
                        size={20}
                        color={focused ? ACTIVE_TEXT : INACTIVE_TEXT}
                        style={styles.medikalSubIcon}
                      />
                      <Text
                        style={[
                          styles.medikalSubLabel,
                          focused ? styles.itemLabelActive : null,
                        ]}
                      >
                        {it.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
          <DrawerItem
            label="Gösterge Paneli"
            focused={isActive("gosterge-paneli")}
            activeTintColor={ACTIVE_TEXT}
            inactiveTintColor={INACTIVE_TEXT}
            activeBackgroundColor={ACTIVE_BG}
            labelStyle={[
              styles.itemLabel,
              isActive("gosterge-paneli") ? styles.itemLabelActive : null,
            ]}
            icon={({ size, color }) => (
              <MaterialIcons name="pie-chart" size={size} color={color} />
            )}
            onPress={() => props.navigation.navigate("gosterge-paneli")}
          />

          <View style={styles.sectionSpacer} />

          <Text style={styles.sectionTitle}>Sistem Yönetimi</Text>
          <View>
            <Pressable
              onPress={() => setFizikselTanimlarExpanded((e) => !e)}
              style={[
                styles.medikalParent,
                fizikselTanimlarSectionActive
                  ? { backgroundColor: ACTIVE_BG }
                  : null,
              ]}
              accessibilityRole="button"
              accessibilityState={{ expanded: fizikselTanimlarExpanded }}
              accessibilityLabel="Fiziksel Tanımlar alt menü"
            >
              <MaterialIcons name="storage" size={24} color={INACTIVE_TEXT} />
              <View style={styles.medikalParentLabelWrap}>
                <Text
                  style={[
                    styles.medikalParentLabel,
                    fizikselTanimlarSectionActive
                      ? styles.itemLabelActive
                      : null,
                  ]}
                  numberOfLines={1}
                >
                  Fiziksel Tanımlar
                </Text>
                <MaterialIcons
                  name={
                    fizikselTanimlarExpanded ? "expand-less" : "expand-more"
                  }
                  size={24}
                  color={INACTIVE_TEXT}
                />
              </View>
            </Pressable>
            {fizikselTanimlarExpanded ? (
              <View style={styles.medikalSubWrap}>
                {FIZIKSEL_TANIMLAR_SUBITEMS.map((it) => {
                  const focused = isActive(it.route);
                  return (
                    <Pressable
                      key={it.route}
                      onPress={() => props.navigation.navigate(it.route)}
                      style={[
                        styles.medikalSubRow,
                        focused ? { backgroundColor: ACTIVE_BG } : null,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={it.label}
                    >
                      <MaterialIcons
                        name={it.icon}
                        size={20}
                        color={focused ? ACTIVE_TEXT : INACTIVE_TEXT}
                        style={styles.medikalSubIcon}
                      />
                      <Text
                        style={[
                          styles.medikalSubLabel,
                          focused ? styles.itemLabelActive : null,
                        ]}
                      >
                        {it.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
          <View>
            <Pressable
              onPress={() => setTicariTanimlarExpanded((e) => !e)}
              style={[
                styles.medikalParent,
                ticariTanimlarSectionActive
                  ? { backgroundColor: ACTIVE_BG }
                  : null,
              ]}
              accessibilityRole="button"
              accessibilityState={{ expanded: ticariTanimlarExpanded }}
              accessibilityLabel="Ticari Tanımlar alt menü"
            >
              <MaterialIcons
                name="desktop-windows"
                size={24}
                color={INACTIVE_TEXT}
              />
              <View style={styles.medikalParentLabelWrap}>
                <Text
                  style={[
                    styles.medikalParentLabel,
                    ticariTanimlarSectionActive ? styles.itemLabelActive : null,
                  ]}
                  numberOfLines={1}
                >
                  Ticari Tanımlar
                </Text>
                <MaterialIcons
                  name={ticariTanimlarExpanded ? "expand-less" : "expand-more"}
                  size={24}
                  color={INACTIVE_TEXT}
                />
              </View>
            </Pressable>
            {ticariTanimlarExpanded ? (
              <View style={styles.medikalSubWrap}>
                {TICARI_TANIMLAR_SUBITEMS.map((it) => {
                  const focused = isActive(it.route);
                  return (
                    <Pressable
                      key={it.route}
                      onPress={() => props.navigation.navigate(it.route)}
                      style={[
                        styles.medikalSubRow,
                        focused ? { backgroundColor: ACTIVE_BG } : null,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={it.label}
                    >
                      <MaterialIcons
                        name={it.icon}
                        size={20}
                        color={focused ? ACTIVE_TEXT : INACTIVE_TEXT}
                        style={styles.medikalSubIcon}
                      />
                      <Text
                        style={[
                          styles.medikalSubLabel,
                          focused ? styles.itemLabelActive : null,
                        ]}
                      >
                        {it.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
          <View>
            <Pressable
              onPress={() => setGostergePaneliTanimExpanded((e) => !e)}
              style={[
                styles.medikalParent,
                gostergePaneliTanimSectionActive
                  ? { backgroundColor: ACTIVE_BG }
                  : null,
              ]}
              accessibilityRole="button"
              accessibilityState={{ expanded: gostergePaneliTanimExpanded }}
              accessibilityLabel="Gösterge Paneli Tanımları alt menü"
            >
              <MaterialIcons name="monitor" size={24} color={INACTIVE_TEXT} />
              <View style={styles.medikalParentLabelWrap}>
                <Text
                  style={[
                    styles.medikalParentLabel,
                    gostergePaneliTanimSectionActive
                      ? styles.itemLabelActive
                      : null,
                  ]}
                  numberOfLines={1}
                >
                  Gösterge Paneli Tanımları
                </Text>
                <MaterialIcons
                  name={
                    gostergePaneliTanimExpanded ? "expand-less" : "expand-more"
                  }
                  size={24}
                  color={INACTIVE_TEXT}
                />
              </View>
            </Pressable>
            {gostergePaneliTanimExpanded ? (
              <View style={styles.medikalSubWrap}>
                {GOSTERGE_PANELI_TANIM_SUBITEMS.map((it) => {
                  const focused = isActive(it.route);
                  return (
                    <Pressable
                      key={it.route}
                      onPress={() => props.navigation.navigate(it.route)}
                      style={[
                        styles.medikalSubRow,
                        focused ? { backgroundColor: ACTIVE_BG } : null,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={it.label}
                    >
                      <MaterialIcons
                        name={it.icon}
                        size={20}
                        color={focused ? ACTIVE_TEXT : INACTIVE_TEXT}
                        style={styles.medikalSubIcon}
                      />
                      <Text
                        style={[
                          styles.medikalSubLabel,
                          focused ? styles.itemLabelActive : null,
                        ]}
                      >
                        {it.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        </View>
      </DrawerContentScrollView>
    </View>
  );
}

export default function DrawerLayout() {
  return (
    <Drawer
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: NAVY },
        headerTintColor: "#E7ECFF",
        headerLeftContainerStyle: { paddingLeft: 4, marginLeft: 0 },
        drawerStyle: { backgroundColor: NAVY, width: 320 },
      }}
      drawerContent={(props) => <CustomDrawerContent {...props} />}
    >
      <Drawer.Screen name="ameliyat-operasyon" options={{ title: "" }} />
      <Drawer.Screen name="ameliyat-esleme" options={{ title: "" }} />
      <Drawer.Screen name="fatura-esleme" options={{ title: "" }} />
      <Drawer.Screen name="teslim-formlari" options={{ title: "" }} />
      <Drawer.Screen name="genel-parametreler" options={{ title: "" }} />
      <Drawer.Screen name="medikal-hastane" options={{ title: "" }} />
      <Drawer.Screen name="medikal-hastane-bolgesi" options={{ title: "" }} />
      <Drawer.Screen name="medikal-doktorlar" options={{ title: "" }} />
      <Drawer.Screen name="medikal-urun-grubu" options={{ title: "" }} />
      <Drawer.Screen name="medikal-urun-tipi" options={{ title: "" }} />
      <Drawer.Screen name="medikal-urun-tanimi" options={{ title: "" }} />
      <Drawer.Screen name="temel-tanimlar-personel" options={{ title: "" }} />
      <Drawer.Screen name="temel-tanimlar-marka" options={{ title: "" }} />
      <Drawer.Screen name="base-sales" options={{ title: "" }} />
      <Drawer.Screen name="base-purchase" options={{ title: "" }} />
      <Drawer.Screen name="gosterge-paneli" options={{ title: "" }} />
      <Drawer.Screen name="fiziksel-birim-tanimlari" options={{ title: "" }} />
      <Drawer.Screen name="fiziksel-durum-tanimlari" options={{ title: "" }} />
      <Drawer.Screen name="fiziksel-stok-kartlari" options={{ title: "" }} />
      <Drawer.Screen name="fiziksel-stok-gruplari" options={{ title: "" }} />
      <Drawer.Screen name="fiziksel-nakliye-tipleri" options={{ title: "" }} />
      <Drawer.Screen name="ticari-firmalar" options={{ title: "" }} />
      <Drawer.Screen name="ticari-firma-gruplari" options={{ title: "" }} />
      <Drawer.Screen name="ticari-fiyat-listeleri" options={{ title: "" }} />
      <Drawer.Screen name="ticari-odeme-tipleri" options={{ title: "" }} />
      <Drawer.Screen name="gosterge-panelleri" options={{ title: "" }} />
      <Drawer.Screen name="gosterge-arac-kutulari" options={{ title: "" }} />
      {/* sistem-*: drawer menüsünde yok; dosyalar/rotalar ilerisi için kayıtlı */}
      <Drawer.Screen name="sistem-genel-ayarlar" options={{ title: "" }} />
      <Drawer.Screen name="sistem-sirket-tanimlari" options={{ title: "" }} />
      <Drawer.Screen name="sistem-tatil-gunleri" options={{ title: "" }} />
      <Drawer.Screen name="sistem-sayfa-yetkileri" options={{ title: "" }} />
      <Drawer.Screen name="sistem-kullanicilar" options={{ title: "" }} />
      <Drawer.Screen name="sistem-kullanici-gruplari" options={{ title: "" }} />
      <Drawer.Screen name="sistem-roller" options={{ title: "" }} />
      <Drawer.Screen name="sistem-sablonlar" options={{ title: "" }} />
      <Drawer.Screen
        name="sistem-zamanlanmis-gorevler"
        options={{ title: "" }}
      />
    </Drawer>
  );
}

const styles = StyleSheet.create({
  drawerRoot: {
    flex: 1,
    backgroundColor: NAVY,
  },
  scrollContent: {
    paddingTop: 8,
  },
  header: {
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  appLogo: {
    width: 200,
    height: 50,
  },
  logoutBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(231,236,255,0.22)",
    backgroundColor: "rgba(231,236,255,0.08)",
  },
  profile: {
    marginTop: 10,
  },
  profileName: {
    color: "#E7ECFF",
    fontSize: 18,
    fontWeight: "800",
    marginTop: 8,
  },
  profileEmail: {
    color: "#B9C5FF",
    fontSize: 13,
    marginTop: 2,
  },
  items: {
    paddingTop: 8,
  },
  sectionTitle: {
    color: "#B9C5FF",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginTop: 10,
    marginBottom: 6,
    paddingHorizontal: 18,
  },
  sectionSpacer: {
    height: 14,
  },
  itemLabel: {
    color: "#E7ECFF",
    fontSize: 15,
    fontWeight: "600",
  },
  itemLabelActive: {
    fontWeight: "900",
  },
  medikalParent: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    paddingStart: 16,
    paddingEnd: 24,
    borderRadius: 4,
  },
  medikalParentLabelWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginStart: 12,
  },
  medikalParentLabel: {
    flex: 1,
    color: INACTIVE_TEXT,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 24,
  },
  medikalSubWrap: {
    paddingBottom: 4,
    marginTop: 2,
  },
  medikalSubRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 9,
    paddingStart: 52,
    paddingEnd: 24,
    borderRadius: 4,
  },
  medikalSubIcon: { marginRight: 10, width: 22 },
  medikalSubLabel: {
    flex: 1,
    color: INACTIVE_TEXT,
    fontSize: 14,
    fontWeight: "600",
  },
  medikalSubNestedParentInner: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minWidth: 0,
  },
  medikalSubSubWrap: {
    paddingBottom: 2,
  },
  medikalSubSubRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingStart: 68,
    paddingEnd: 24,
    borderRadius: 4,
  },
  medikalSubSubIcon: { marginRight: 10, width: 20 },
  medikalSubSubLabel: {
    flex: 1,
    color: INACTIVE_TEXT,
    fontSize: 13,
    fontWeight: "600",
  },
});
