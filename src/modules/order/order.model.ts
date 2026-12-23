import { Schema, model, Types, type Model } from 'mongoose';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled';
export type OrderStatus = 'pending' | 'completed' | 'cancelled';

export interface IOrderItem {
  productId: Types.ObjectId;
  sellerId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface IOrder {
  buyerId: string;
  items: IOrderItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  transactionId?: string;
  couponCode?: string;
  discountAmount?: number;
  createdAt: Date;
  updatedAt: Date;
}

export type OrderModel = Model<IOrder>;

const orderItemSchema = new Schema<IOrderItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    sellerId: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true },
  },
  { _id: false },
);

const orderSchema = new Schema<IOrder, OrderModel>(
  {
    buyerId: { type: String, required: true },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'cancelled'],
      required: true,
    },
    orderStatus: {
      type: String,
      enum: ['pending', 'completed', 'cancelled'],
      required: true,
    },
    transactionId: { type: String },
    couponCode: { type: String },
    discountAmount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

// Never leak the hidden coupon code in any serialized order response.
orderSchema.set('toJSON', {
  transform: (_doc, ret) => {
    const record = ret as unknown as Record<string, unknown>;
    delete record.couponCode;
    return record;
  },
});

export const Order = model<IOrder, OrderModel>('Order', orderSchema);
