import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import Typography from "@/components/ui/Typography";
import React from "react";
import { View } from "react-native";
import { EditOrderAddressForm } from "./edit-order/EditOrderAddressForm";
import { EditOrderBuyerForm } from "./edit-order/EditOrderBuyerForm";
import { EditOrderNotes } from "./edit-order/EditOrderNotes";
import { OrderInitialData, useEditOrderForm } from "./edit-order/useEditOrderForm";
import { WarningFillIcon } from "@/components/icons";
import { colors } from "@/constants/tokens";

export interface EditOrderModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  orderId: string;
  initialData: OrderInitialData;
}

export function EditOrderModal({
  visible, onClose, onSuccess, orderId, initialData,
}: EditOrderModalProps) {
  const { fields, setters, errors, submitting, handleSubmit, handleClose } =
    useEditOrderForm(orderId, initialData, visible, onSuccess, onClose);

  return (
    <BottomSheet
      visible={visible}
      // Refused while saving — the sheet slides back.
      onClose={handleClose}
      title="Edit Order Details"
      subtitle="Update buyer information before sending to NCM"
      footerInScroll
      footer={
        <View className="gap-3">
          <Button
            label="Save Changes"
            variant="primary"
            onPress={handleSubmit}
            isLoading={submitting}
            disabled={submitting}
            noShadow
          />
          <Button label="Cancel" variant="tertiary" onPress={handleClose} disabled={submitting} noShadow />
        </View>
      }
    >
      <View className="bg-amber-50 rounded-xl p-4 mb-5 flex-row items-start gap-3">
        <WarningFillIcon width={18} height={18} color={colors.warning} />
        <Typography variation="body-sm" className="flex-1 text-amber-900">
          Please verify all details carefully. Once sent to NCM, it cannot be edited.
        </Typography>
      </View>

      <View className="gap-6">
        <EditOrderBuyerForm
          name={fields.name}
          email={fields.email}
          phone={fields.phone}
          onNameChange={setters.setName}
          onEmailChange={setters.setEmail}
          onPhoneChange={setters.setPhone}
          errors={errors}
        />
        <EditOrderAddressForm
          street={fields.street}
          city={fields.city}
          district={fields.district}
          onStreetChange={setters.setStreet}
          onCityChange={setters.setCity}
          onDistrictChange={setters.setDistrict}
          errors={errors}
        />
        <EditOrderNotes
          notes={fields.notes}
          onNotesChange={setters.setNotes}
        />
      </View>
    </BottomSheet>
  );
}
