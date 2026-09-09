export class DashboardStatsDto {
  totalOrders: number;
  totalSell: number;
  totalDeliveryCharge: number;
}

export class DashboardSummaryDto {
  today: DashboardStatsDto;
  overall: DashboardStatsDto;
}
