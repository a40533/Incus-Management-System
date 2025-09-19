// frontend/src/pages/DashboardPage.jsx
import React, { useEffect, useState } from "react";
import useIncusStore from "../../store/incus";
import InstanceTable from "../../components/InstanceTable";
import EnhancedInstanceTable from "../../components/EnhancedInstanceTable";
import InstanceDetails from "../../components/InstanceDetails";
import CreateInstanceModal from "../../components/CreateInstanceModal";
import CreateBulkModal from "../../components/CreateBulkModalFixed";
import DashboardOverview from "../../components/DashboardOverview";
import NetworkTable from "../../components/NetworkTable";
import ProfileTable from "../../components/ProfileTable";
import BaseHeader from "../partials/BaseHeader";
import { useTheme } from "../../contexts/ThemeContext";
import { PlusCircle, Plus, BarChart3, Activity, History, Users, List, BarChart, Network, Shield } from "lucide-react";
import CreateNetworkModal from "../../components/CreateNetworkModal";
import CreateProfileModal from "../../components/CreateProfileModal";

function DashboardPage() {
  const { 
    fetchMyInstances, 
    instances, 
    loading, 
    error,
    selectedInstance,
    setSelectedInstance,
    clearSelectedInstance,
    clearError
  } = useIncusStore();
  
  const { isDarkMode } = useTheme();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [isCreateNetworkModalOpen, setIsCreateNetworkModalOpen] = useState(false);
  const [isCreateProfileModalOpen, setIsCreateProfileModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('instances');

  useEffect(() => {
    fetchMyInstances();
  }, [fetchMyInstances]);

  // Close modals when ESC key is pressed
  useEffect(() => {
    const handleEsc = (event) => {
      if (event.keyCode === 27) {
        setIsCreateModalOpen(false);
        setIsBulkModalOpen(false);
        setIsCreateNetworkModalOpen(false);
        setIsCreateProfileModalOpen(false);
        clearSelectedInstance();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [clearSelectedInstance]);

  const handleCloseInstanceDetails = () => {
    clearSelectedInstance();
  };

  const handleCreateSuccess = () => {
    // The store handles optimistic updates automatically
    // Add a small delay to let the optimistic update show, then refresh if needed
    setTimeout(() => {
      if (activeTab === 'instances') {
        fetchMyInstances(true); // Force refresh only after delay
      }
    }, 2000); // 2 second delay to let optimistic update be visible
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return <DashboardOverview onTabChange={setActiveTab} />;
      case 'networks':
        return <NetworkTable />;
      case 'profiles':
        return <ProfileTable />;
      case 'instances':
      default:
        return (
          <>
            {/* Stats Cards for Instances Tab */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <div className="flex items-center">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Users className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total Instances</p>
                    <p className="text-2xl font-bold text-gray-900">{instances.length}</p>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <div className="flex items-center">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <Activity className="h-6 w-6 text-green-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Running</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {instances.filter(i => i.status === 'running').length}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <div className="flex items-center">
                  <div className="p-2 bg-red-100 rounded-lg">
                    <Activity className="h-6 w-6 text-red-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Stopped</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {instances.filter(i => i.status === 'stopped').length}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <div className="flex items-center">
                  <div className="p-2 bg-purple-100 rounded-lg">
                    <BarChart3 className="h-6 w-6 text-purple-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total CPU Cores</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {instances.reduce((sum, i) => sum + i.cpu_count, 0)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Error Display */}
            {error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                    <span className="text-red-800">{error}</span>
                  </div>
                  <button
                    onClick={clearError}
                    className="text-red-600 hover:text-red-800"
                  >
                    ×
                  </button>
                </div>
              </div>
            )}

            {/* Instances Table */}
            <div className="bg-white shadow rounded-2xl p-6">
              {loading ? (
                <div className="flex justify-center py-10">
                  <div className="flex items-center gap-2 text-gray-500">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                    <span>Loading instances...</span>
                  </div>
                </div>
              ) : instances.length === 0 ? (
                <div className="text-center py-12">
                  <div className="mx-auto h-24 w-24 text-gray-300 mb-4">
                    <Users size={96} />
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No instances found</h3>
                  <p className="text-gray-500 mb-6">
                    Get started by creating your first instance or importing existing ones.
                  </p>
                  <div className="flex justify-center gap-3">
                    <button
                      onClick={() => setIsCreateModalOpen(true)}
                      className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
                    >
                      Create Instance
                    </button>
                    <button
                      onClick={() => setIsBulkModalOpen(true)}
                      className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition"
                    >
                      Import Instances
                    </button>
                  </div>
                </div>
              ) : (
                <EnhancedInstanceTable instances={instances} />
              )}
            </div>
          </>
        );
    }
  };

  const renderHeaderActions = () => {
    switch (activeTab) {
      case 'networks':
        return (
          <button
            onClick={() => setIsCreateNetworkModalOpen(true)}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-4 py-2 rounded-lg shadow-md transition"
          >
            <Plus size={18} />
            Create Network
          </button>
        );
      case 'profiles':
        return (
          <button
            onClick={() => setIsCreateProfileModalOpen(true)}
            className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white font-medium px-4 py-2 rounded-lg shadow-md transition"
          >
            <Plus size={18} />
            Create Profile
          </button>
        );
      case 'instances':
      default:
        return (
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded-lg shadow-md transition"
            >
              <Plus size={18} />
              Create Instance
            </button>
            <button
              onClick={() => setIsBulkModalOpen(true)}
              className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-medium px-4 py-2 rounded-lg shadow-md transition"
            >
              <PlusCircle size={18} />
              Create Bulk
            </button>
          </div>
        );
    }
  };

  return (
    <>
      <BaseHeader />
      <div className="container mx-auto px-6 py-6">
        {/* Header Section */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">
              Incus Dashboard
            </h1>
            <p className="text-gray-600 mt-2">
              Manage your Incus instances, networks, and profiles
            </p>
            {/* Quick Stats */}
            <div className="flex gap-6 mt-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <span className="text-sm text-gray-600">
                  {instances.length} Instance{instances.length !== 1 ? 's' : ''}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-indigo-500 rounded-full"></div>
                <span className="text-sm text-gray-600">
                  Networks
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-teal-500 rounded-full"></div>
                <span className="text-sm text-gray-600">
                  Profiles
                </span>
              </div>
            </div>
          </div>
          {renderHeaderActions()}
        </div>

        {/* Navigation Tabs */}
        <div className="mb-8">
          <nav className="flex space-x-8 border-b border-gray-200">
            <button
              onClick={() => setActiveTab('instances')}
              className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${
                activeTab === 'instances'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <List size={18} />
              Instances
            </button>
            <button
              onClick={() => setActiveTab('networks')}
              className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${
                activeTab === 'networks'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <Network size={18} />
              Networks
            </button>
            <button
              onClick={() => setActiveTab('profiles')}
              className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${
                activeTab === 'profiles'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <Shield size={18} />
              Profiles
            </button>

            <button
              onClick={() => setActiveTab('overview')}
              className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${
                activeTab === 'overview'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <BarChart size={18} />
              Overview
            </button>
          </nav>
        </div>

        {/* Content based on active tab */}
        {renderTabContent()}

        {/* Modals */}
        <CreateInstanceModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSuccess={() => {
            setIsCreateModalOpen(false);
            handleCreateSuccess();
          }}
        />

        <CreateBulkModal
          isOpen={isBulkModalOpen}
          onClose={() => setIsBulkModalOpen(false)}
          onSuccess={() => {
            setIsBulkModalOpen(false);
            handleCreateSuccess();
          }}
        />

        {isCreateNetworkModalOpen && (
          <CreateNetworkModal
            onClose={() => setIsCreateNetworkModalOpen(false)}
            onSuccess={() => {
              setIsCreateNetworkModalOpen(false);
              handleCreateSuccess();
            }}
          />
        )}

        {isCreateProfileModalOpen && (
          <CreateProfileModal
            onClose={() => setIsCreateProfileModalOpen(false)}
            onSuccess={() => {
              setIsCreateProfileModalOpen(false);
              handleCreateSuccess();
            }}
          />
        )}

        {/* Instance Details Modal */}
        {selectedInstance && (
          <InstanceDetails
            instance={selectedInstance}
            onClose={handleCloseInstanceDetails}
          />
        )}
      </div>
    </>
  );
}

export default DashboardPage;
