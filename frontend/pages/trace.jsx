import { useState } from 'react';
import ProtectedRoute from '../components/auth/ProtectedRoute';
import api from '../lib/api';
import { toast } from 'react-hot-toast';

export default function TraceProduct() {
  const [serialNumber, setSerialNumber] = useState('');
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!serialNumber.trim()) return toast.error('Enter serial number');
    setLoading(true);
    try {
      const res = await api.get(`/trace/product/${serialNumber}`);
      setProduct(res.data);
      toast.success('Product found');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Product not found');
      setProduct(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-2xl font-bold mb-6">Trace Product by Serial Number</h1>
          <form onSubmit={handleSearch} className="flex gap-2 mb-6">
            <input
              type="text"
              placeholder="Enter serial number (e.g., TV55-20250413-0001)"
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              className="flex-1 border rounded-lg px-4 py-2"
              required
            />
            <button type="submit" disabled={loading} className="bg-blue-600 text-white px-6 py-2 rounded-lg">
              {loading ? 'Searching...' : 'Search'}
            </button>
          </form>

          {product && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-4">Product Details</h2>
              <div className="space-y-2">
                <p><strong>Serial Number:</strong> {product.serialNumber}</p>
                <p><strong>Product Model:</strong> {product.productModel}</p>
                <p><strong>Product Name:</strong> {product.productName}</p>
                <p><strong>Price:</strong> {product.price} DZD</p>
                <p><strong>Status:</strong> 
                  <span className={`ml-2 px-2 py-1 rounded text-xs ${
                    product.status === 'IN_STOCK' ? 'bg-green-100 text-green-800' :
                    product.status === 'RESERVED' ? 'bg-yellow-100 text-yellow-800' :
                    product.status === 'SOLD' ? 'bg-blue-100 text-blue-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>{product.status}</span>
                </p>
                <p><strong>Owner:</strong> {product.owner}</p>
                {product.orderNumber && <p><strong>Order Number:</strong> {product.orderNumber}</p>}
                <p><strong>Created At:</strong> {new Date(product.createdAt).toLocaleString()}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}