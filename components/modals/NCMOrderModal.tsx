import { Button } from "@/components/ui/Button";
import { FormInput } from "@/components/atoms/FormInput";
import { FormPicker, PickerOption } from "@/components/atoms/FormPicker";
import { Typography } from "@/components/ui/Typography";
import {
  createNCMOrder,
  fetchNCMBranches,
  NCMBranch,
  NCMCreateOrderParams,
} from "@/lib/ncm-helpers";
import { supabase } from "@/lib/supabase";
import {
  cleanNepaliPhone,
  isValidNepaliPhone,
} from "@/lib/validations/create-order";
import { BlurView } from "expo-blur";
import React, { useEffect, useState } from "react";
import { XIcon } from "@/components/icons";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, colors } from "@/constants/tokens";

interface NCMOrderModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: (ncmOrderId: number, deliveryType: string) => void;
  orderData: {
    orderId: string;
    orderCode: string;
    buyerName: string;
    buyerPhone: string;
    shippingAddress: {
      street: string;
      city: string;
      district: string;
      country: string;
      phone: string;
    };
    productTitle: string;
    totalAmount: number;
    shippingFee: number;
    notes?: string;
    vref_id?: string;
    /** Prepaid (coin-paid) order — default the COD amount to 0, nothing to collect. */
    paidWithThriftcoin?: boolean;
  };
}

const deliveryTypeOptions: PickerOption[] = [
  // { label: "Door to Door (NCM Pickup & Delivery)", value: "Door2Door" },
  {
    label: "Branch to Door (Drop at Branch, NCM Delivers)",
    value: "Branch2Door",
  },
  // { label: "Door to Branch (NCM Pickup, Collect at Branch)", value: "Door2Branch" },
  {
    label: "Branch to Branch (Drop & Collect at Branch)",
    value: "Branch2Branch",
  },
];

export const NCMOrderModal: React.FC<NCMOrderModalProps> = ({
  visible,
  onClose,
  onSuccess,
  orderData,
}) => {
  const insets = useSafeAreaInsets();
  const [branches, setBranches] = useState<NCMBranch[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [name, setName] = useState(orderData.buyerName);
  const [phone, setPhone] = useState(orderData.buyerPhone);
  const [phone2, setPhone2] = useState("");
  const [address, setAddress] = useState(
    [
      orderData.shippingAddress.street,
      orderData.shippingAddress.city,
      orderData.shippingAddress.district,
    ]
      .filter((part) => part && part.trim())
      .join(", "),
  );
  const [fromBranch, setFromBranch] = useState("");
  const [destinationBranch, setDestinationBranch] = useState("");
  const [packageName, setPackageName] = useState(orderData.productTitle);
  const [deliveryType, setDeliveryType] = useState<string>("Door2Door");
  const [weight, setWeight] = useState("1");
  const [instruction, setInstruction] = useState(orderData.notes || "");
  // Coin-paid orders are prepaid — nothing to collect on delivery.
  const [codCharge, setCodCharge] = useState(
    orderData.paidWithThriftcoin ? "0" : orderData.totalAmount.toString(),
  );

  useEffect(() => {
    if (visible) {
      loadBranches();
    }
  }, [visible]);

  const loadBranches = async () => {
    setLoadingBranches(true);
    const result = await fetchNCMBranches();
    if (result.success) {
      setBranches(result.data);
    } else {
      Alert.alert("Error", "Failed to load NCM branches. Please try again.");
    }
    setLoadingBranches(false);
  };

  const branchOptions: PickerOption[] = branches.map((branch) => ({
    label: branch.district_name
      ? `${branch.name} - ${branch.district_name}`
      : branch.name,
    value: branch.name,
    description: branch.areas_covered || undefined,
    searchableText: `${branch.areas_covered || ""} ${branch.district_name || ""}`,
  }));

  const handleSubmit = async () => {
    if (!name.trim()) {
      Alert.alert("Error", "Customer name is required");
      return;
    }
    if (!phone.trim()) {
      Alert.alert("Error", "Customer phone is required");
      return;
    }

    const cleanedPhone = cleanNepaliPhone(phone);
    if (!isValidNepaliPhone(cleanedPhone)) {
      Alert.alert(
        "Invalid Phone Number",
        "Please enter a valid 10-digit Nepali mobile number (e.g., 98XXXXXXXX, 97XXXXXXXX, or 96XXXXXXXX)",
      );
      return;
    }

    if (!address.trim()) {
      Alert.alert("Error", "Delivery address is required");
      return;
    }
    if (!fromBranch) {
      Alert.alert("Error", "Please select a pickup branch");
      return;
    }
    if (!destinationBranch) {
      Alert.alert("Error", "Please select a destination branch");
      return;
    }
    if (!codCharge || parseFloat(codCharge) <= 0) {
      Alert.alert("Error", "COD charge must be greater than 0");
      return;
    }

    setSubmitting(true);

    const cleanedPhone2 = phone2.trim() ? cleanNepaliPhone(phone2) : undefined;

    try {
      // Re-check the order right before creating the NCM pickup: the buyer can
      // cancel while this modal sits open, and NCM has no cancel API to undo a
      // created pickup. (The DB update afterwards is guarded too — this just
      // avoids creating an orphan pickup at NCM in the common case.)
      const { data: freshOrder } = await supabase
        .from("orders")
        .select("status, ncm_order_id")
        .eq("id", orderData.orderId)
        .single();
      if (freshOrder && (freshOrder.status !== "pending" || freshOrder.ncm_order_id)) {
        Alert.alert(
          freshOrder.status === "cancelled" ? "Order Cancelled" : "Order Updated",
          freshOrder.status === "cancelled"
            ? "This order was cancelled by the buyer and can no longer be shipped."
            : "This order is no longer pending. Please refresh and try again.",
        );
        onClose();
        return;
      }

      const params: NCMCreateOrderParams = {
        name: name.trim(),
        phone: cleanedPhone,
        phone2: cleanedPhone2,
        cod_charge: parseFloat(codCharge).toFixed(2),
        address: address.trim(),
        fbranch: fromBranch,
        branch: destinationBranch,
        package: packageName.trim() || undefined,
        vref_id: orderData.vref_id || undefined,
        instruction: instruction.trim() || undefined,
        delivery_type: deliveryType as any,
        weight: weight || undefined,
      };

      const result = await createNCMOrder(params);

      if (result.success && result.data) {
        onSuccess(result.data.orderid, deliveryType);
      } else {
        Alert.alert("Error", result.error || "Failed to create NCM order");
      }
    } catch (error) {
      console.error("Error creating NCM order:", error);
      Alert.alert("Error", "An unexpected error occurred. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={{ flex: 1 }}>
        {/* Blur backdrop */}
        <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: alpha(colors.ink, 0.45) },
          ]}
        />
        {/* Tap-to-dismiss area above the sheet */}
        <Pressable style={{ flex: 1 }} onPress={onClose} />

        {/* Sheet */}
        <View
          style={{
            height: "80%",
            backgroundColor: colors.white,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            overflow: "hidden",
          }}
        >
          {/* Drag handle */}
          <View className="items-center pt-3 pb-1">
            <View
              style={{
                width: 36,
                height: 4,
                borderRadius: 2,
                backgroundColor: colors.line,
              }}
            />
          </View>

          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={{ flex: 1 }}
          >
          {/* Header */}
          <View className="px-5 pb-3 border-b border-gray-100 flex-row items-center justify-between">
            <View className="flex-1">
              <Typography variation="h3">Move to NCM</Typography>
              <Typography variation="caption" intent="muted" className="mt-0.5">
                Order: {orderData.orderCode}
              </Typography>
            </View>
            <TouchableOpacity
              onPress={onClose}
              className="ml-4 w-9 h-9 rounded-full items-center justify-center"
              style={{ backgroundColor: colors.canvasSunk }}
            >
              <XIcon width={15} height={15} />
            </TouchableOpacity>
          </View>

          {loadingBranches ? (
            <View className="flex-1 justify-center items-center">
              <ActivityIndicator size="large" color={colors.ink} />
              <Typography variation="body-sm" intent="muted" className="mt-3">
                Loading NCM branches...
              </Typography>
            </View>
          ) : (
            <ScrollView
              className="flex-1"
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 120 }}
            >
              <View className="px-4 pt-4">
                {/* Customer Information */}
                <View className="mb-6">
                  <Typography variation="h5" className="mb-3">
                    Customer Information
                  </Typography>

                  <FormInput
                    label="Customer Name"
                    value={name}
                    onChangeText={setName}
                    placeholder="Enter customer name"
                    required
                    editable={false}
                  />

                  <FormInput
                    label="Phone Number"
                    value={phone}
                    onChangeText={setPhone}
                    placeholder="Enter phone number"
                    keyboardType="phone-pad"
                    required
                    editable={false}
                  />

                  <FormInput
                    label="Secondary Phone (Optional)"
                    value={phone2}
                    onChangeText={setPhone2}
                    placeholder="Enter secondary phone"
                    keyboardType="phone-pad"
                  />
                </View>

                {/* Delivery Address */}
                <View className="mb-6">
                  <Typography variation="h5" className="mb-3">
                    Delivery Address
                  </Typography>

                  <FormInput
                    label="Full Address"
                    value={address}
                    onChangeText={setAddress}
                    placeholder="Street, City, District"
                    multiline
                    numberOfLines={3}
                    required
                    editable={false}
                  />
                </View>

                {/* Branch Selection */}
                <View className="mb-6">
                  <Typography variation="h5" className="mb-3">
                    Branch Selection
                  </Typography>

                  <FormPicker
                    label="Pickup Branch (From)"
                    value={fromBranch}
                    onChange={setFromBranch}
                    options={branchOptions}
                    placeholder="Select pickup branch"
                    required
                  />

                  <FormPicker
                    label="Destination Branch (To)"
                    value={destinationBranch}
                    onChange={setDestinationBranch}
                    options={branchOptions}
                    placeholder="Select destination branch"
                    required
                  />
                </View>

                {/* Order Details */}
                <View className="mb-6">
                  <Typography variation="h5" className="mb-3">
                    Order Details
                  </Typography>

                  <FormInput
                    label="Package Name"
                    value={packageName}
                    onChangeText={setPackageName}
                    placeholder="Enter package name"
                    editable={false}
                  />

                  <FormInput
                    label="COD Amount (including delivery)"
                    value={codCharge}
                    onChangeText={setCodCharge}
                    placeholder="Enter COD amount"
                    keyboardType="numeric"
                    required
                    editable={false}
                  />

                  <FormPicker
                    label="Delivery Type"
                    value={deliveryType}
                    onChange={setDeliveryType}
                    options={deliveryTypeOptions}
                    placeholder="Select delivery type"
                    required
                  />

                  <FormInput
                    label="Weight (kg)"
                    value={weight}
                    onChangeText={setWeight}
                    placeholder="Enter weight in kg"
                    keyboardType="numeric"
                  />

                  <FormInput
                    label="Delivery Instructions (Optional)"
                    value={instruction}
                    onChangeText={setInstruction}
                    placeholder="Any special instructions..."
                    multiline
                    numberOfLines={3}
                    editable={false}
                  />
                </View>
              </View>
            </ScrollView>
          )}

          {/* Submit Button */}
          {!loadingBranches && (
            <View
              style={{
                position: "absolute",
                bottom: 0,
                left: 0,
                right: 0,
                backgroundColor: colors.white,
                borderTopWidth: 1,
                borderTopColor: colors.canvasSunk,
                paddingHorizontal: 20,
                paddingTop: 12,
                paddingBottom: insets.bottom + 12,
              }}
            >
              <Button
                label="Create NCM Order"
                onPress={handleSubmit}
                isLoading={submitting}
                disabled={submitting || loadingBranches}
                variant="primary"
                fullWidth
              />
            </View>
          )}
          </KeyboardAvoidingView>
        </View>
      </View>
    </Modal>
  );
};
