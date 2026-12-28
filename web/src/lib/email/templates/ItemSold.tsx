import { formatCheckoutPrice } from '@/utils/formatPrice';
import {
  Body,
  Column,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from '@react-email/components';

interface ItemSoldEmailProps {
  sellerName?: string;
  itemName?: string;
  salePrice?: number;
  currency?: string;
  buyerName?: string;
  orderId?: string;
  saleDate?: string;
  shippingDeadline?: string;
  orderDetailsUrl?: string;
}

export const ItemSoldEmail = ({
  sellerName = 'Seller',
  itemName = 'Vintage Denim Jacket',
  salePrice = 45.0,
  currency = 'NPR',
  buyerName = 'John D.',
  orderId = '#12345',
  saleDate = new Date().toLocaleDateString(),
  shippingDeadline = new Date(
    Date.now() + 3 * 24 * 60 * 60 * 1000
  ).toLocaleDateString(),
  orderDetailsUrl = 'https://www.thriftverse.shop/seller/orders',
}: ItemSoldEmailProps) => (
  <Html>
    <Head />
    <Preview>Congratulations! Your item "{itemName}" has been sold</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={logoContainer}>
          <Img
            src="https://www.thriftverse.shop/images/vertical-logo.png"
            alt="Thriftverse Logo"
            style={logo}
          />
        </Section>

        <Heading style={h1}>🎉 Congratulations, {sellerName}!</Heading>
        <Text style={text}>
          Great news! Your item <strong>{itemName}</strong> has been purchased
          and is ready to be shipped.
        </Text>

        <Section style={priceContainer}>
          <Text style={priceLabel}>Sale Amount</Text>
          <Text style={priceValue}>
            {formatCheckoutPrice(salePrice, currency)}
          </Text>
        </Section>

        <Section style={infoContainer}>
          <Row>
            <Column>
              <Text style={infoLabel}>Buyer</Text>
              <Text style={infoValue}>{buyerName}</Text>
            </Column>
            <Column>
              <Text style={infoLabel}>Order ID</Text>
              <Text style={infoValue}>{orderId}</Text>
            </Column>
          </Row>
          <Row style={{ marginTop: '16px' }}>
            <Column>
              <Text style={infoLabel}>Sale Date</Text>
              <Text style={infoValue}>{saleDate}</Text>
            </Column>
            <Column>
              <Text style={infoLabel}>Ship By</Text>
              <Text style={infoValue}>{shippingDeadline}</Text>
            </Column>
          </Row>
        </Section>

        <Heading style={h2}>Next Steps</Heading>
        <Section style={stepsContainer}>
          <Text style={stepText}>
            <strong>1.</strong> Package your item securely
          </Text>
          <Text style={stepText}>
            <strong>2.</strong> Click "Move to NCM" button in your dashboard to
            create an order ID in Nepal Can Move (NCM) system. Write this order
            ID on your package label.
          </Text>
          <Text style={stepText}>
            <strong>3.</strong> Send your package to the nearest NCM branch with
            the order ID clearly mentioned on the label
          </Text>
        </Section>

        <Section style={buttonContainer}>
          <Link style={button} href={orderDetailsUrl}>
            View Order Details
          </Link>
        </Section>

        <Section style={tipContainer}>
          <Text style={tipTitle}>💡 Shipping Tips</Text>
          <Text style={tipText}>
            • Use appropriate packaging to protect the item
            <br />
            • Include a thank you note for a personal touch
            <br />
            • Take photos of the packaged item before shipping
            <br />• Keep your tracking number handy
          </Text>
        </Section>

        <Text style={footer}>
          Your earnings will be available in your account after the buyer
          confirms delivery.
          <br />
          <br />
          If you have any questions, please contact our seller support team at{' '}
          <Link href="https://www.thriftverse.shop/contact" style={footerLink}>
            www.thriftverse.shop/contact
          </Link>
          <br />
          <br />
          Happy selling!
          <br />
          The Thriftverse Team
        </Text>
      </Container>
    </Body>
  </Html>
);

export default ItemSoldEmail;

const main = {
  backgroundColor: '#f9fafb',
  fontFamily:
    '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Ubuntu,sans-serif',
};

const container = {
  backgroundColor: '#ffffff',
  margin: '0 auto',
  padding: '0',
  marginBottom: '40px',
  maxWidth: '600px',
  borderRadius: '16px',
  boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
  overflow: 'hidden',
};

const logoContainer = {
  textAlign: 'center' as const,
  padding: '48px 0 24px',
  backgroundColor: '#ffffff',
};

const logo = {
  width: '100px',
  height: '100px',
  margin: '0 auto',
};

const h1 = {
  color: '#1f2937',
  fontSize: '28px',
  fontWeight: 'bold',
  margin: '30px 0 20px',
  padding: '0 48px',
  textAlign: 'center' as const,
};

const h2 = {
  color: '#1f2937',
  fontSize: '22px',
  fontWeight: '600' as const,
  margin: '32px 0 16px',
  padding: '0 48px',
};

const text = {
  color: '#4b5563',
  fontSize: '16px',
  lineHeight: '26px',
  padding: '0 48px',
  marginBottom: '16px',
};

const priceContainer = {
  padding: '24px',
  backgroundColor: '#ecfdf5',
  margin: '24px auto',
  borderRadius: '12px',
  border: '2px solid #10b981',
  maxWidth: '400px',
  textAlign: 'center' as const,
};

const priceLabel = {
  color: '#065f46',
  fontSize: '14px',
  fontWeight: '600' as const,
  margin: '0 0 8px',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.5px',
};

const priceValue = {
  color: '#10b981',
  fontSize: '36px',
  fontWeight: '700' as const,
  margin: '0',
};

const infoContainer = {
  padding: '24px',
  backgroundColor: '#f3f4f6',
  margin: '24px auto',
  borderRadius: '12px',
  border: '1px solid #e5e7eb',
  maxWidth: '500px',
};

const infoLabel = {
  color: '#6b7280',
  fontSize: '13px',
  fontWeight: '500' as const,
  margin: '0 0 6px',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.5px',
};

const infoValue = {
  color: '#111827',
  fontSize: '16px',
  fontWeight: '600' as const,
  margin: '0',
};

const stepsContainer = {
  padding: '0 48px',
  marginTop: '20px',
  marginBottom: '24px',
};

const stepText = {
  color: '#4b5563',
  fontSize: '15px',
  lineHeight: '28px',
  margin: '10px 0',
};

const buttonContainer = {
  padding: '32px 48px',
  textAlign: 'center' as const,
};

const button = {
  backgroundColor: '#10b981',
  borderRadius: '10px',
  color: '#ffffff',
  fontSize: '16px',
  fontWeight: '600' as const,
  textDecoration: 'none',
  textAlign: 'center' as const,
  display: 'inline-block',
  padding: '14px 32px',
  boxShadow: '0 2px 8px rgba(16, 185, 129, 0.25)',
};

const tipContainer = {
  backgroundColor: '#ecfdf5',
  borderLeft: '4px solid #10b981',
  padding: '24px 32px',
  margin: '24px auto',
  borderRadius: '8px',
  maxWidth: '500px',
};

const tipTitle = {
  color: '#065f46',
  fontSize: '16px',
  fontWeight: '600' as const,
  margin: '0 0 12px',
  textAlign: 'center' as const,
};

const tipText = {
  color: '#047857',
  fontSize: '14px',
  lineHeight: '22px',
  margin: '0',
};

const footer = {
  color: '#6b7280',
  fontSize: '14px',
  lineHeight: '22px',
  padding: '24px 48px',
  textAlign: 'center' as const,
  borderTop: '1px solid #e5e7eb',
  marginTop: '24px',
};

const footerLink = {
  color: '#10b981',
  textDecoration: 'none',
};
