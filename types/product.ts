export interface Product {
  _id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  storeId: string;
  storeName: string;
  unit: string;
  price: number;
  discountPrice?: number | null;
  stock: number;
  imageUrl: string;
  isFeatured: boolean;
}