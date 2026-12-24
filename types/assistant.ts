export interface AssistantProductRec {
  _id: string;
  name: string;
  unit: string;
  price: number;
  discountPrice?: number | null;
  stock: number;
  storeName: string;
  image?: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  recommendations?: AssistantProductRec[];
  isError?: boolean;
}