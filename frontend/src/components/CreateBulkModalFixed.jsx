// frontend/src/components/CreateBulkModalFixed.jsx
import React, { useState, useEffect } from "react";
import { toast } from "react-hot-toast";
import { createBulkInstances, getProfiles, getNetworks } from "../utils/axios";
import useIncusStore from "../store/incus";
import { X } from "lucide-react";

function CreateBulkModalFixed({ isOpen, onClose, onSuccess }) {
  const [availableProfiles, setAvailableProfiles] = useState([]);
  const [availableNetworks, setAvailableNetworks] = useState([]);
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [loadingNetworks, setLoadingNetworks] = useState(false);
  const [hasError, setHasError] = useState(false);
  
  const [formData, setFormData] = useState({
    count: 1,
    base_name: "",
    image: "ubuntu/jammy",
    description: "",
    cpu_count: 1,
    memory_size: 1024 * 1024 * 1024, // 1GB in bytes
    disk_size: 10 * 1024 * 1024 * 1024, // 10GB in bytes
    profile: "default", // Add profile selection
    network: "", // Add network selection (optional)
  });

  // Safe store access
  const store = useIncusStore();
  const fetchInstances = store?.fetchInstances || (() => Promise.resolve());
  const profiles = Array.isArray(store?.profiles) ? store.profiles : [];

  useEffect(() => {
    // Fetch profiles and networks when modal opens
    if (isOpen) {
      const initializeModal = async () => {
        try {
          await Promise.allSettled([
            fetchProfiles(),
            fetchNetworks()
          ]);
        } catch (error) {
          console.error('Error initializing modal:', error);
          setHasError(true);
        }
      };
      
      initializeModal();
      
      // Listen for profile and network creation events to refresh dropdowns
      const handleProfileCreated = () => {
        fetchProfiles();
      };
      
      const handleNetworkCreated = () => {
        fetchNetworks();
      };
      
      window.addEventListener('profileCreated', handleProfileCreated);
      window.addEventListener('networkCreated', handleNetworkCreated);
      
      return () => {
        window.removeEventListener('profileCreated', handleProfileCreated);
        window.removeEventListener('networkCreated', handleNetworkCreated);
      };
    }
  }, [isOpen]);

  const fetchProfiles = async () => {
    setLoadingProfiles(true);
    try {
      console.log('DEBUG: Starting to fetch available profiles...');
      const response = await getProfiles();
      console.log('DEBUG: Profile API response received:', response);
      console.log('DEBUG: Profile response type:', typeof response);
      console.log('DEBUG: Profile response keys:', Object.keys(response || {}));
      
      // Handle paginated response structure from DRF (same as CreateInstanceModal)
      if (response && response.data && response.data.results && Array.isArray(response.data.results)) {
        console.log('DEBUG: Setting available profiles from paginated response:', response.data.results);
        setAvailableProfiles(response.data.results);
      } else if (response && response.data && Array.isArray(response.data)) {
        console.log('DEBUG: Setting available profiles from response.data:', response.data);
        setAvailableProfiles(response.data);
      } else if (response && Array.isArray(response)) {
        console.log('DEBUG: Setting available profiles to array:', response);
        setAvailableProfiles(response);
      } else {
        console.log('DEBUG: Unexpected profile response format, setting default profile');
        setAvailableProfiles([{ name: "default", description: "Default profile" }]);
      }
    } catch (error) {
      console.error('DEBUG: Error fetching profiles:', error);
      setAvailableProfiles([{ name: "default", description: "Default profile" }]);
    } finally {
      setLoadingProfiles(false);
    }
  };

  const fetchNetworks = async () => {
    setLoadingNetworks(true);
    try {
      console.log('DEBUG: Starting to fetch available networks...');
      const response = await getNetworks();
      console.log('DEBUG: Network API response received:', response);
      console.log('DEBUG: Network response type:', typeof response);
      console.log('DEBUG: Network response keys:', Object.keys(response || {}));
      
      // Handle paginated response structure from DRF (same as CreateInstanceModal)
      if (response && response.data && response.data.results && Array.isArray(response.data.results)) {
        console.log('DEBUG: Setting available networks from paginated response:', response.data.results);
        setAvailableNetworks(response.data.results);
      } else if (response && response.data && Array.isArray(response.data)) {
        console.log('DEBUG: Setting available networks from response.data:', response.data);
        setAvailableNetworks(response.data);
      } else if (response && Array.isArray(response)) {
        console.log('DEBUG: Setting available networks to array:', response);
        setAvailableNetworks(response);
      } else {
        console.log('DEBUG: Unexpected network response format, setting empty array');
        setAvailableNetworks([]);
      }
    } catch (error) {
      console.error('DEBUG: Error fetching networks:', error);
      setAvailableNetworks([]);
    } finally {
      setLoadingNetworks(false);
    }
  };

  if (!isOpen) return null;

  // Add error boundary protection
  if (hasError) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-40 flex justify-center items-center z-50 p-4">
        <div className="bg-white w-full max-w-2xl rounded-2xl shadow-xl p-6 relative">
          <h3 className="text-lg font-medium text-red-600 mb-4">Error Loading Modal</h3>
          <p className="text-gray-600 mb-4">There was an error loading the bulk create modal.</p>
          <div className="flex justify-end space-x-3">
            <button
              onClick={() => {
                setHasError(false);
                onClose();
              }}
              className="px-4 py-2 rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300 transition"
            >
              Close
            </button>
            <button
              onClick={() => {
                setHasError(false);
                window.location.reload();
              }}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition"
            >
              Reload Page
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleChange = (e) => {
    try {
      const { name, value, type } = e.target;
      
      // Prevent spaces in base_name
      if (name === 'base_name' && value.includes(' ')) {
        toast.error("Base name cannot contain spaces. Use hyphens or underscores instead.");
        return;
      }
      
      const finalValue = type === 'number' ? Number(value) : value;
      setFormData(prev => ({ ...prev, [name]: finalValue }));
    } catch (error) {
      console.error("Error in handleChange:", error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const toastId = toast.loading("Creating instances...");
    
    try {
      const payload = {
        count: Number(formData.count),
        base_name: formData.base_name,
        image: formData.image,
        description: formData.description,
        cpu_count: Number(formData.cpu_count),
        memory_size: Number(formData.memory_size),
        disk_size: Number(formData.disk_size),
        profile: formData.profile,
        network: formData.network,
      };

      console.log('DEBUG: Bulk create payload:', payload);
      console.log('DEBUG: Available profiles:', availableProfiles);
      console.log('DEBUG: Available networks:', availableNetworks);
      console.log('DEBUG: Selected profile:', formData.profile);
      console.log('DEBUG: Selected network:', formData.network);

      const response = await createBulkInstances(payload);
      const data = response?.data || {};

      // Validate response structure
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid response format from server');
      }

      if (data.failures && data.failures.length > 0) {
        toast.error(
          `${data.total_created || 0} created, ${data.total_failed || 0} failed`,
          { id: toastId, duration: 8000 }
        );
      } else {
        toast.success(
          `${data.total_created || formData.count} instances created successfully!`,
          { id: toastId }
        );
      }
      
      // Broadcast event to trigger UI updates globally
      window.dispatchEvent(new CustomEvent('instancesCreated', { 
        detail: { 
          count: data.total_created || formData.count,
          failures: data.failures || []
        } 
      }));

      // Close modal first to prevent any UI state conflicts
      if (onSuccess) {
        onSuccess();
      } else {
        onClose();
      }
      
      // Add a small delay before refreshing to allow instances to fully initialize
      setTimeout(async () => {
        try {
          await fetchInstances();
        } catch (refreshError) {
          console.warn("Failed to refresh instances after bulk creation:", refreshError);
          // Don't show an error toast here as the creation was successful
        }
      }, 1000); // 1 second delay
    } catch (error) {
      console.error("Bulk creation error:", error);
      const message = error?.response?.data?.error || error?.message || "Creation failed";
      toast.error(`Error: ${message}`, { id: toastId, duration: 8000 });
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex justify-center items-center z-50 p-4">
      <div className="bg-white w-full max-w-2xl max-h-[90vh] rounded-2xl shadow-xl relative flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center border-b p-6">
          <h2 className="text-xl font-semibold text-gray-800">
            Create Bulk Instances (Database Mode)
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Form Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-600">
                  Base Name *
                </label>
                <input
                  type="text"
                  name="base_name"
                  value={formData.base_name}
                  onChange={handleChange}
                  required
                  className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
                  placeholder="my-instance"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-600">
                  Count * (max 50)
                </label>
                <input
                  type="number"
                  name="count"
                  min="1"
                  max="50"
                  value={formData.count}
                  onChange={handleChange}
                  required
                  className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-600">
                Description
              </label>
              <input
                type="text"
                name="description"
                value={formData.description}
                onChange={handleChange}
                className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
                placeholder="Bulk created instances for testing"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-600">
                Image Alias *
              </label>
              <input
                type="text"
                name="image"
                value={formData.image}
                onChange={handleChange}
                required
                className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
                placeholder="ubuntu/jammy"
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-600">
                  CPU Count
                </label>
                <input
                  type="number"
                  name="cpu_count"
                  min="1"
                  max="32"
                  value={formData.cpu_count}
                  onChange={handleChange}
                  className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-600">
                  Memory (GB)
                </label>
                <input
                  type="number"
                  name="memory_size"
                  min="1"
                  max="128"
                  value={Math.round(formData.memory_size / (1024 * 1024 * 1024))}
                  onChange={(e) => {
                    const gb = Number(e.target.value);
                    const bytes = gb * 1024 * 1024 * 1024;
                    setFormData(prev => ({ ...prev, memory_size: bytes }));
                  }}
                  className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-600">
                  Disk (GB)
                </label>
                <input
                  type="number"
                  name="disk_size"
                  min="1"
                  max="1000"
                  value={Math.round(formData.disk_size / (1024 * 1024 * 1024))}
                  onChange={(e) => {
                    const gb = Number(e.target.value);
                    const bytes = gb * 1024 * 1024 * 1024;
                    setFormData(prev => ({ ...prev, disk_size: bytes }));
                  }}
                  className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-600">
                  Profile
                </label>
                <select
                  name="profile"
                  value={formData.profile}
                  onChange={handleChange}
                  className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
                >
                  {loadingProfiles ? (
                    <option value="default">Loading profiles...</option>
                  ) : availableProfiles.length === 0 ? (
                    <option value="default">Default Profile</option>
                  ) : (
                    availableProfiles.map((profile) => (
                      <option key={profile?.name || Math.random()} value={profile?.name || 'default'}>
                        {profile?.name || 'Unknown'} {profile?.description ? `- ${profile.description}` : ''}
                      </option>
                    ))
                  )}
                </select>
                {/* Debug info - temporary */}
                <div className="text-xs text-gray-500 mt-1">
                  Profiles loaded: {availableProfiles.length}, Loading: {loadingProfiles.toString()}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-600">
                  Network (Optional)
                </label>
                <select
                  name="network"
                  value={formData.network}
                  onChange={handleChange}
                  className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
                >
                  <option value="">Auto (default network)</option>
                  {loadingNetworks ? (
                    <option value="" disabled>Loading networks...</option>
                  ) : availableNetworks.length > 0 ? (
                    availableNetworks.map((network) => (
                      <option key={network?.name || Math.random()} value={network?.name || ''}>
                        {network?.name || 'Unknown'} {network?.description ? `- ${network.description}` : ''}
                      </option>
                    ))
                  ) : (
                    <option value="" disabled>No networks available</option>
                  )}
                </select>
                {/* Debug info - temporary */}
                <div className="text-xs text-gray-500 mt-1">
                  Networks loaded: {availableNetworks.length}, Loading: {loadingNetworks.toString()}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end space-x-3 pt-4 border-t">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition"
              >
                Create Instances
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default CreateBulkModalFixed;
