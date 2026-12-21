import { Schema, model, Types, type Model } from 'mongoose';

export type PaymentGateway = 'stripe';
export type PaymentStatus = 'pending' | 'success' | 'failed' | 'cancelled';

export interface IPayment {
  orderId: Types.ObjectId;
  buyerId: string;
  transactionId: string;
  gateway: PaymentGateway;
  amount: number;
  status: PaymentStatus;
  validatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type PaymentModel = Model<IPayment>;

const paymentSchema = new Schema<IPayment, PaymentModel>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    buyerId: { type: String, required: true },
    transactionId: { type: String, required: true },
    gateway: { type: String, enum: ['stripe'], required: true },
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending', 'success', 'failed', 'cancelled'],
      default: 'pending',
    },
    validatedAt: { type: Date },
  },
  { timestamps: true },
);

export const Payment = model<IPayment, PaymentModel>('Payment', paymentSchema);
