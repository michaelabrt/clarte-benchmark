import type { ID, Money } from "../types/common.js";
import type { OrderStatus } from "../types/order.js";
import { orderModel } from "../models/order-model.js";
import { productModel } from "../models/product-model.js";
import { reviewModel } from "../models/review-model.js";
import { userModel } from "../models/user-model.js";

export interface SalesReport {
  totalOrders: number;
  totalRevenue: Money;
  averageOrderValue: Money;
  ordersByStatus: Record<string, number>;
}

export interface ProductReport {
  totalProducts: number;
  activeProducts: number;
  outOfStockProducts: number;
  averagePrice: number;
  topRatedProducts: Array<{ productId: ID; name: string; rating: number }>;
}

export interface CustomerReport {
  totalCustomers: number;
  activeCustomers: number;
  newCustomersThisMonth: number;
}

export class AnalyticsService {
  async getSalesReport(): Promise<SalesReport> {
    const orders = await orderModel.findAll();
    const completedOrders = orders.filter((o) => o.status === "delivered");

    const totalRevenue = completedOrders.reduce(
      (sum, o) => ({ amount: sum.amount + o.total.amount, currency: "USD" as const }),
      { amount: 0, currency: "USD" as const },
    );

    const averageOrderValue =
      completedOrders.length > 0
        ? { amount: Math.round((totalRevenue.amount / completedOrders.length) * 100) / 100, currency: "USD" as const }
        : { amount: 0, currency: "USD" as const };

    const ordersByStatus: Record<string, number> = {};
    for (const order of orders) {
      ordersByStatus[order.status] = (ordersByStatus[order.status] ?? 0) + 1;
    }

    return {
      totalOrders: orders.length,
      totalRevenue,
      averageOrderValue,
      ordersByStatus,
    };
  }

  async getProductReport(): Promise<ProductReport> {
    const products = await productModel.findAll();
    const activeProducts = products.filter((p) => p.status === "active");
    const outOfStock = products.filter((p) => p.status === "out_of_stock");

    const avgPrice =
      products.length > 0
        ? products.reduce((sum, p) => sum + p.price.amount, 0) / products.length
        : 0;

    const topRated: Array<{ productId: ID; name: string; rating: number }> = [];
    for (const product of activeProducts.slice(0, 10)) {
      const rating = await reviewModel.getAverageRating(product.id);
      if (rating > 0) {
        topRated.push({ productId: product.id, name: product.name, rating });
      }
    }
    topRated.sort((a, b) => b.rating - a.rating);

    return {
      totalProducts: products.length,
      activeProducts: activeProducts.length,
      outOfStockProducts: outOfStock.length,
      averagePrice: Math.round(avgPrice * 100) / 100,
      topRatedProducts: topRated.slice(0, 5),
    };
  }

  async getCustomerReport(): Promise<CustomerReport> {
    const users = await userModel.findAll();
    const customers = users.filter((u) => u.role === "customer");
    const active = customers.filter((u) => u.status === "active");

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const newThisMonth = customers.filter(
      (u) => new Date(u.createdAt) >= monthStart,
    );

    return {
      totalCustomers: customers.length,
      activeCustomers: active.length,
      newCustomersThisMonth: newThisMonth.length,
    };
  }
}

export const analyticsService = new AnalyticsService();
// updated: 2026-02-05T10:00:00
// commit-4: 2026-01-15
// commit-6: 2026-02-05
