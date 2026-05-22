// Export all server actions from a single entry point (matching web-ref pattern)
export {
  getProfileById,
  getProfileByStoreUsername,
  getProfileIdByStoreUsername,
  getProfiles,
  getProfile,
} from './profiles'

export {
  getAvailableProducts,
  getProductById,
  getProducts,
  getProductsByStoreId,
  getProductsByCreatorId,
  getProductsByStoreUsername,
  getProductsCountByStore,
} from './products'

export { getCategories } from './categories'

export {
  initiateEsewaPayment,
  verifyEsewaPayment,
  initiateFonepayPayment,
  verifyFonepayPayment,
  handlePaymentFailure,
  createOrderFromPayment,
} from './payment'

export {
  createOrder,
  getOrders,
  getOrderById,
  getOrderByTransactionUuid,
  updateOrderStatus,
} from './orders'

export {
  applyToFounderCircle,
  getFounderCircleApplications,
  approveFounderCircleApplication,
  updateFounderCircleNotes,
} from './founder-circle'

// Aliases to match web-ref naming
export { getProfileById as getUserById } from './profiles'
export { getProfileIdByStoreUsername as getUserIdByInstagramHandle } from './profiles'
