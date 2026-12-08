
import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import toast, { Toaster } from "react-hot-toast";
import { useAuth } from "../Context/Auth";

const API_URL = process.env.REACT_APP_API_URL || "";

const STATUS_OPTIONS = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

const statusBadgeClass = (status) => {
  switch (status) {
    case "pending":
      return "bg-secondary";
    case "processing":
      return "bg-info";
    case "shipped":
      return "bg-primary";
    case "delivered":
      return "bg-success";
    case "cancelled":
      return "bg-danger";
    default:
      return "bg-secondary";
  }
};

const formatAddress = (address) => {
  if (!address) return null;

  if (typeof address === "string") {
    return address;
  }

  return [
    address.address,
    address.city,
    address.province,
    address.postalCode,
    address.country,
  ]
    .filter(Boolean)
    .join(", ");
};

const formatPrice = (price) => {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(Number(price) || 0);
};

const formatDate = (dateStr) => {
  if (!dateStr) return "Date unavailable";

  const date = new Date(dateStr);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleString("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const AdminOrders = () => {
  const { auth } = useAuth();

  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingOrder, setUpdatingOrder] = useState(null);

  // Fetch all customer orders
  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);

      if (!auth?.token) {
        console.error("Admin authentication token is missing.");
        toast.error("Please log in again.");
        return;
      }

      const { data } = await axios.get(
        `${API_URL}/api/order/orders`,
        {
          headers: {
            Authorization: `Bearer ${auth.token}`,
          },
        }
      );

      console.log("Orders response:", data);

      if (data.success) {
        setOrders(data.orders || []);
      } else {
        setOrders([]);
        toast.error(
          data.message || data.error || "No orders found."
        );
      }
    } catch (error) {
      console.error("Admin orders error:", error);
      console.error("Server response:", error.response?.data);
      console.error("HTTP status:", error.response?.status);

      toast.error(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Error fetching orders."
      );
    } finally {
      setLoading(false);
    }
  }, [auth?.token]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Search and filter orders
  const displayedOrders = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return orders.filter((order) => {
      const customerName = (
        order.customer?.name ||
        order.user?.name ||
        ""
      ).toLowerCase();

      const customerEmail = (
        order.customer?.email ||
        order.user?.email ||
        ""
      ).toLowerCase();

      const orderNumber = (
        order.orderNumber ||
        order._id ||
        ""
      ).toLowerCase();

      const matchesSearch =
        !search ||
        customerName.includes(search) ||
        customerEmail.includes(search) ||
        orderNumber.includes(search);

      const matchesStatus =
        !statusFilter || order.orderStatus === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, searchTerm, statusFilter]);

  // Confirm and update order status
  const handleStatusChange = async (order, newStatus) => {
    const oldStatus = order.orderStatus || "pending";

    if (newStatus === oldStatus) return;

    const customerName =
      order.customer?.name ||
      order.user?.name ||
      "this customer";

    const confirmed = window.confirm(
      `Are you sure you want to update this order?\n\n` +
      `Order Number: ${order.orderNumber || order._id}\n` +
      `Customer: ${customerName}\n` +
      `Current Status: ${oldStatus}\n` +
      `New Status: ${newStatus}\n\n` +
      `Click OK to confirm or Cancel to keep the current status.`
    );

    if (!confirmed) return;

    try {
      if (!auth?.token) {
        toast.error("Please log in again.");
        return;
      }

      setUpdatingOrder(order._id);

      const { data } = await axios.put(
        `${API_URL}/api/order/order/${order._id}/status`,
        {
          orderStatus: newStatus,
        },
        {
          headers: {
            Authorization: `Bearer ${auth.token}`,
          },
        }
      );

      if (data.success) {
        toast.success("Order status updated successfully.");
        await fetchOrders();
      } else {
        toast.error(
          data.message || data.error || "Error updating order status."
        );
      }
    } catch (error) {
      console.error("Update order status error:", error);
      console.error("Server response:", error.response?.data);
      console.error("HTTP status:", error.response?.status);

      toast.error(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Error updating order status."
      );
    } finally {
      setUpdatingOrder(null);
    }
  };

  return (
    <div className="card">
      <Toaster position="top-right" />

      <div className="card-header bg-primary text-white d-flex justify-content-between align-items-center flex-wrap gap-2">
        <h5 className="mb-0">Customer Orders</h5>

        <button
          type="button"
          className="btn btn-light btn-sm"
          onClick={fetchOrders}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh Orders"}
        </button>
      </div>

      <div className="card-body">

        {/* Search and filters */}
        <div className="row g-3 mb-4">

          <div className="col-md-7">
            <label className="form-label fw-semibold">
              Search Orders
            </label>

            <input
              type="text"
              className="form-control"
              placeholder="Search customer name, email or order number..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />

            <small className="text-muted">
              Search using a customer's name, email address or order number.
            </small>
          </div>

          <div className="col-md-5">
            <label className="form-label fw-semibold">
              Filter by Status
            </label>

            <select
              className="form-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>

              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </option>
              ))}
            </select>
          </div>

        </div>

        {/* Order count */}
        <div className="d-flex justify-content-between align-items-center flex-wrap mb-3">
          <p className="text-muted mb-0">
            Showing <strong>{displayedOrders.length}</strong> of{" "}
            <strong>{orders.length}</strong> orders
          </p>

          {(searchTerm || statusFilter) && (
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("");
              }}
            >
              Clear Search and Filters
            </button>
          )}
        </div>

        {/* Loading */}
        {loading ? (
          <div className="text-center py-4">
            <div
              className="spinner-border text-primary"
              role="status"
            >
              <span className="visually-hidden">Loading...</span>
            </div>

            <p className="text-muted mt-2">
              Loading customer orders...
            </p>
          </div>
        ) : displayedOrders.length > 0 ? (

          displayedOrders.map((order) => (
            <div
              key={order._id}
              className="border rounded p-3 mb-3"
            >

              {/* Customer information */}
              <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                <div>
                  <strong>
                    {order.customer?.name ||
                      order.user?.name ||
                      "Guest Customer"}
                  </strong>

                  <div
                    className="text-muted"
                    style={{ fontSize: "13px" }}
                  >
                    {order.customer?.email ||
                      order.user?.email ||
                      "No email available"}
                  </div>

                  {order.customer?.phone && (
                    <div
                      className="text-muted"
                      style={{ fontSize: "13px" }}
                    >
                      {order.customer.phone}
                    </div>
                  )}

                  <div
                    className="text-muted"
                    style={{ fontSize: "12px" }}
                  >
                    Order Number:{" "}
                    {order.orderNumber || order._id}
                  </div>

                  <div
                    className="text-muted"
                    style={{ fontSize: "12px" }}
                  >
                    Placed: {formatDate(order.createdAt)}
                  </div>
                </div>

                <span
                  className={`badge ${statusBadgeClass(
                    order.orderStatus
                  )}`}
                >
                  {order.orderStatus || "pending"}
                </span>
              </div>

              <hr className="my-3" />

              {/* Products */}
              <h6>Ordered Products</h6>

              <ul
                className="list-unstyled mb-3"
                style={{ fontSize: "14px" }}
              >
                {(order.products || []).map((item, index) => (
                  <li
                    key={item._id || item.product || index}
                    className="mb-2"
                  >
                    <div className="d-flex justify-content-between gap-2">
                      <span>
                        {item.name} × {item.quantity}
                      </span>

                      <strong>
                        {formatPrice(
                          Number(item.price || 0) *
                            Number(item.quantity || 0)
                        )}
                      </strong>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Delivery address */}
              {order.deliveryAddress && (
                <div className="mb-2">
                  <strong style={{ fontSize: "13px" }}>
                    Delivery Address:
                  </strong>

                  <p
                    className="text-muted mb-1"
                    style={{ fontSize: "13px" }}
                  >
                    {formatAddress(order.deliveryAddress)}
                  </p>
                </div>
              )}

              {/* Payment information */}
              <div className="mb-2">
                <strong style={{ fontSize: "13px" }}>
                  Payment:
                </strong>

                <span
                  className="text-muted"
                  style={{ fontSize: "13px" }}
                >
                  {" "}
                  {order.paymentMethod || "Not specified"}
                  {" | "}
                  {order.paymentStatus || "Unknown"}
                </span>
              </div>

              {/* Order totals */}
              <div className="border-top pt-2 mt-2">
                {order.subtotal !== undefined && (
                  <div className="d-flex justify-content-between">
                    <span>Subtotal</span>
                    <span>{formatPrice(order.subtotal)}</span>
                  </div>
                )}

                <div className="d-flex justify-content-between">
                  <span>Delivery Fee</span>
                  <span>{formatPrice(order.deliveryFee)}</span>
                </div>

                <div className="d-flex justify-content-between mt-2">
                  <strong>Total</strong>
                  <strong>{formatPrice(order.totalAmount)}</strong>
                </div>
              </div>

              {/* Update status */}
              <div className="d-flex align-items-center flex-wrap gap-2 mt-3">
                <label
                  className="form-label mb-0"
                  style={{ fontSize: "13px" }}
                >
                  Update Order Status:
                </label>

                <select
                  className="form-select form-select-sm"
                  style={{ width: "170px" }}
                  value={order.orderStatus || "pending"}
                  disabled={updatingOrder === order._id}
                  onChange={(e) =>
                    handleStatusChange(order, e.target.value)
                  }
                >
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status.charAt(0).toUpperCase() + status.slice(1)}
                    </option>
                  ))}
                </select>

                {updatingOrder === order._id && (
                  <span className="text-muted small">
                    Updating...
                  </span>
                )}
              </div>

            </div>
          ))

        ) : (
          <div className="text-center py-5">
            <h6>No orders found</h6>

            <p className="text-muted mb-0">
              {searchTerm || statusFilter
                ? "Try changing your search term or status filter."
                : "There are currently no customer orders."}
            </p>
          </div>
        )}

      </div>
    </div>
  );
};

export default AdminOrders;
