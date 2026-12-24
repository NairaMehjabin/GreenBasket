<div align="center">

# 🧺✨ GreenBasket — Smart Grocery Marketplace & Delivery System ✨🧺

### *Fresh produce, zero clutter, and role-powered crates from pantry to porch* 🌿🥕🍅

![Next.js](https://img.shields.io/badge/Next.js-App%20Router-394d22?style=for-the-badge&logo=nextdotjs&logoColor=FFFDF5)
![Express](https://img.shields.io/badge/Express.js-REST%20%2B%20Auth-556B2F?style=for-the-badge&logo=express&logoColor=FFFDF5)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20%26%20Mongoose-394d22?style=for-the-badge&logo=mongodb&logoColor=FFFDF5)
![Better Auth](https://img.shields.io/badge/Better%20Auth-Google%20OAuth-de5b2d?style=for-the-badge)
![Stripe](https://img.shields.io/badge/Stripe-Payments-556B2F?style=for-the-badge&logo=stripe&logoColor=FFFDF5)
![Gemini](https://img.shields.io/badge/Gemini%20API-Grocery%20AI-de5b2d?style=for-the-badge&logo=googlegemini&logoColor=FFFDF5)

</div>

---

## 🌿 About GreenBasket

**GreenBasket** is a full-stack smart grocery ordering and delivery marketplace connecting **Customers** 🛍️, **Store Managers** 🏪, and **Administrators** 🛡️. Shoppers can explore stores, filter and paginate products, manage quantities, check out with delivery addresses, complete Stripe webhook-backed payments, track orders, and chat with a Gemini-powered grocery assistant. Store managers handle store-scoped inventory and fulfillment stages, while admins monitor aggregated analytics, accounts, and transactions.

> 🎨 **Brand Palette:** Cream `#FFFDF5` · Sage & Olive `#556B2F` / `#394d22` · Terracotta `#de5b2d`

---

## 🌐 Live Links & Repositories

| Resource | Destination |
| :--- | :--- |
| 🚀 **Live Site** | `https://your-greenbasket-live-url.example.com` |
| 💻 **Client Repository** | `https://github.com/NairaMehjabin/GreenBasket` |
| ⚙️ **Server Repository** | `https://github.com/NairaMehjabin/GreenBasket-Server` |

---

## ✨ Key Features

- 🏠 **Storefront & Motion:** Responsive role-aware navbar with live cart badge, footer, 3-slide animated hero carousel, featured picks, special offers, value highlights, category-filtered paginated shop, and auth-gated product details with post-login return redirects.
- 🔐 **Auth & RBAC:** Email/password flows, password validation, Google OAuth via **Better Auth** mounted on Express with MongoDB adapter, and protected routes for `customer`, `manager`, and `admin`.
- 🛒 **Customer Desk:** Live order metrics, cart `+` / `−` / remove actions, delivery address checkout, Stripe `/success`, `/fail`, and `/cancel` callbacks, order cancellation, and profile updates.
- 🏬 **Store Manager Desk:** Store-isolated analytics (total, available, low-stock, out-of-stock, orders, sales), CRUD catalog items with image uploads, and fulfillment transitions (`pending`, `confirm`, `cancel`, `Ready for Delivery`, `Out for Delivery`, `Processing`).
- 📊 **Admin Desk:** MongoDB aggregation overviews, manager activation/deactivation, payment status-filterable transaction logs, and profile editing.
- 🤖 **AI Grocery Assistant:** Gemini-backed chat endpoint and drawer for meal ideas, weekly lists, ingredient swaps, and unit conversions.
- ⏳ **States & Resilience:** Branded `FullscreenLoader.tsx` transitions, skeleton loaders, custom 404/error screens, and empty states.

---

## 📦 Packages & Stack

| Layer | Packages |
| :--- | :--- |
| 🎨 **Frontend** | `next` · `react` · `typescript` · `tailwindcss` · `framer-motion` · `better-auth` · `lucide-react` · `react-hot-toast` |
| ⚙️ **Backend** | `express` · `typescript` · `mongoose` · `mongodb` · `better-auth` · `@better-auth/mongo-adapter` · `cors` · `dotenv` · `stripe` · `@google/genai` |