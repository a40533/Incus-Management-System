// frontend/src/components/CreateInstanceModal.jsx
import React, { useState, useEffect } from "react";
import { toast } from "react-hot-toast";
import useIncusStore from "../store/incus";
import { getProfiles, getNetworks } from "../utils/axios";
import { X, Server } from "lucide-react";
import Cookies from "js-cookie";

function CreateInstanceModal({ isOpen, onClose, onSuccess }) {
  const { createInstance, loading } = useIncusStore();
  const [availableImages, setAvailableImages] = useState([]);
  const [loadingImages, setLoadingImages] = useState(false);
  const [availableProfiles, setAvailableProfiles] = useState([]);
  const [availableNetworks, setAvailableNetworks] = useState([]);
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [loadingNetworks, setLoadingNetworks] = useState(false);
  
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    image: "ubuntu/jammy",
    cpu_count: 1,
    memory_size_gb: 1, // GB
    disk_size_gb: 10,  // GB
    instance_type: "container",
    architecture: "x86_64",
    profile: "",
    network: "",
  });

  // Fetch available images, profiles, and networks when modal opens
  useEffect(() => {
    if (isOpen) {
      fetchAvailableImages();
      fetchAvailableProfiles();
      fetchAvailableNetworks();
      
      // Listen for profile and network creation events to refresh dropdowns
      const handleProfileCreated = () => {
        fetchAvailableProfiles();
      };
      
      const handleNetworkCreated = () => {
        fetchAvailableNetworks();
      };
      
      window.addEventListener('profileCreated', handleProfileCreated);
      window.addEventListener('networkCreated', handleNetworkCreated);
      
      return () => {
        window.removeEventListener('profileCreated', handleProfileCreated);
        window.removeEventListener('networkCreated', handleNetworkCreated);
      };
    }
  }, [isOpen]);

  const fetchAvailableImages = async () => {
    setLoadingImages(true);
    try {
      // Fetch available images from the backend
      const response = await fetch('/api/instances/available_images/', {
        headers: {
          'Authorization': `Bearer ${Cookies.get('access_token')}`,
          'Content-Type': 'application/json',
        },
      });
      
      if (response.ok) {
        const images = await response.json();
        // Extract aliases from the images
        const imageOptions = [];
        images.forEach(img => {
          if (img.aliases && img.aliases.length > 0) {
            img.aliases.forEach(alias => {
              imageOptions.push({
                alias: alias.name,
                description: `${alias.description || img.description} (${img.architecture})`
              });
            });
          }
        });
        setAvailableImages(imageOptions);
      } else {
        throw new Error('Failed to fetch images');
      }
    } catch (error) {
      console.error('Failed to fetch images:', error);
      // Fallback to default images
      setAvailableImages([
        { alias: "ubuntu/jammy", description: "Ubuntu 22.04 LTS (Jammy Jellyfish)" },
        { alias: "ubuntu/plucky", description: "Ubuntu 24.04 LTS (Plucky Plover)" },
        { alias: "ubuntu/jammy/amd64", description: "Ubuntu 22.04 LTS AMD64" },
      ]);
    } finally {
      setLoadingImages(false);
    }
  };

  const fetchAvailableProfiles = async () => {
    setLoadingProfiles(true);
    try {
      console.log('DEBUG: Starting to fetch available profiles...');
      const response = await getProfiles();
      console.log('DEBUG: Profile API response received:', response);
      console.log('DEBUG: Profile response type:', typeof response);
      console.log('DEBUG: Profile response keys:', Object.keys(response || {}));
      
      // Handle paginated response structure from DRF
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
        console.log('DEBUG: Unexpected profile response format, setting empty array');
        setAvailableProfiles([]);
      }
    } catch (error) {
      console.error('DEBUG: Error fetching profiles:', error);
      setAvailableProfiles([]);
    } finally {
      setLoadingProfiles(false);
    }
  };

  const fetchAvailableNetworks = async () => {
    setLoadingNetworks(true);
    try {
      console.log('DEBUG: Starting to fetch available networks...');
      const response = await getNetworks();
      console.log('DEBUG: Network API response received:', response);
      console.log('DEBUG: Network response type:', typeof response);
      console.log('DEBUG: Network response keys:', Object.keys(response || {}));
      
      // Handle paginated response structure from DRF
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

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    let parsedValue = value;
    
    // Prevent spaces in instance name
    if (name === 'name' && value.includes(' ')) {
      toast.error("Instance name cannot contain spaces. Use hyphens or underscores instead.");
      return;
    }
    
    if (type === 'number') {
      parsedValue = parseInt(value) || 0;
    }
    
    setFormData((prev) => ({ ...prev, [name]: parsedValue }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const toastId = toast.loading("Creating instance...");
    
    try {
      const instanceData = {
        ...formData,
        // The backend serializer now handles GB to bytes conversion
        // No need to manually convert memory_size and disk_size
      };
      
      await createInstance(instanceData);
      toast.success("Instance created successfully!", { id: toastId });
      
      // Call success callback to refresh the UI
      if (onSuccess) {
        onSuccess();
      }
      
      onClose();
      
      // Reset form
      setFormData({
        name: "",
        description: "",
        image: "ubuntu/jammy",
        cpu_count: 1,
        memory_size_gb: 1,
        disk_size_gb: 10,
        instance_type: "container",
        architecture: "x86_64",
        profile: "",
        network: "",
      });
    } catch (error) {
      toast.error("Failed to create instance", { id: toastId });
      console.error('Failed to create instance:', error);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex justify-center items-center z-50 p-4">
      <div className="bg-white w-full max-w-2xl max-h-[90vh] rounded-2xl shadow-xl relative animate-fadeIn flex flex-col">
        {/* Header - Fixed */}
        <div className="flex justify-between items-center border-b p-6 pb-4 flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center">
              <Server className="h-4 w-4 text-blue-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-800">
              Create New Instance
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* Form - Scrollable */}
        <div className="flex-1 overflow-y-auto px-6">
          <form onSubmit={handleSubmit} className="py-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-600">
              Instance Name *
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
              className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
              placeholder="my-instance"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-600">
              Description
            </label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={2}
              className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
              placeholder="Describe your instance..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-600">
              Image Alias
            </label>
            <select
              name="image"
              value={formData.image}
              onChange={handleChange}
              required
              className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
            >
              {loadingImages ? (
                <option value="">Loading images...</option>
              ) : availableImages.length === 0 ? (
                <option value="">No images available</option>
              ) : (
                availableImages.map((img) => (
                  <option key={img.alias} value={img.alias}>
                    {img.description}
                  </option>
                ))
              )}
            </select>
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
                <option value="">Select Profile (Optional)</option>
                {loadingProfiles ? (
                  <option value="" disabled>Loading profiles...</option>
                ) : availableProfiles.length === 0 ? (
                  <option value="" disabled>No profiles available</option>
                ) : (
                  availableProfiles.map((profile) => (
                    <option key={profile.name} value={profile.name}>
                      {profile.name} - {profile.description}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-600">
                Network
              </label>
              <select
                name="network"
                value={formData.network}
                onChange={handleChange}
                className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
              >
                <option value="">Select Network (Optional)</option>
                {loadingNetworks ? (
                  <option value="" disabled>Loading networks...</option>
                ) : availableNetworks.length === 0 ? (
                  <option value="" disabled>No networks available</option>
                ) : (
                  availableNetworks.map((network) => (
                    <option key={network.name} value={network.name}>
                      {network.name} - {network.description}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-600">
                CPU Cores
              </label>
              <input
                type="number"
                name="cpu_count"
                value={formData.cpu_count}
                onChange={handleChange}
                min="1"
                max="32"
                className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-600">
                Memory (GB)
              </label>
              <input
                type="number"
                name="memory_size_gb"
                value={formData.memory_size_gb}
                onChange={handleChange}
                min="1"
                max="128"
                className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-600">
                Disk Size (GB)
              </label>
              <input
                type="number"
                name="disk_size_gb"
                value={formData.disk_size_gb}
                onChange={handleChange}
                min="1"
                max="1000"
                className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-600">
                Instance Type
              </label>
              <select
                name="instance_type"
                value={formData.instance_type}
                onChange={handleChange}
                className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
              >
                <option value="container">Container</option>
                <option value="virtual-machine">Virtual Machine</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-600">
              Architecture
            </label>
            <select
              name="architecture"
              value={formData.architecture}
              onChange={handleChange}
              className="w-full p-2 mt-1 border rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
            >
              <option value="x86_64">x86_64</option>
              <option value="aarch64">aarch64</option>
              <option value="i686">i686</option>
            </select>
          </div>

          {/* Actions */}
          <div className="flex justify-end space-x-3 pt-4 border-t mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !formData.name.trim()}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {loading ? 'Creating...' : 'Create Instance'}
            </button>
          </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default CreateInstanceModal;
