import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { installPackages } from '../utils/axios';

const PackageInstallModal = ({ isOpen, onClose, instance }) => {
  const [packages, setPackages] = useState(['']);
  const [packageManager, setPackageManager] = useState('auto');
  const [updateSystem, setUpdateSystem] = useState(true);
  const [installOptions, setInstallOptions] = useState([]);
  const [isInstalling, setIsInstalling] = useState(false);
  const [installationResult, setInstallationResult] = useState(null);

  if (!isOpen) return null;

  const addPackageField = () => {
    setPackages([...packages, '']);
  };

  const removePackageField = (index) => {
    if (packages.length > 1) {
      setPackages(packages.filter((_, i) => i !== index));
    }
  };

  const updatePackage = (index, value) => {
    const newPackages = [...packages];
    newPackages[index] = value;
    setPackages(newPackages);
  };

  const handleInstall = async () => {
    const validPackages = packages.filter(pkg => pkg.trim() !== '');
    
    if (validPackages.length === 0) {
      toast.error('Please enter at least one package name');
      return;
    }

    setIsInstalling(true);
    setInstallationResult(null);

    try {
      const response = await installPackages(instance.id, {
        packages: validPackages,
        package_manager: packageManager,
        update_system: updateSystem,
        install_options: installOptions
      });

      setInstallationResult(response.data);
      
      if (response.data.success) {
        toast.success(`Successfully installed packages: ${validPackages.join(', ')}`);
      } else {
        toast.error('Package installation failed');
      }
    } catch (error) {
      console.error('Package installation error:', error);
      const errorMessage = error.response?.data?.error || 'Failed to install packages';
      toast.error(errorMessage);
      setInstallationResult({
        success: false,
        error: errorMessage,
        results: error.response?.data?.results || {}
      });
    } finally {
      setIsInstalling(false);
    }
  };

  const handleClose = () => {
    setPackages(['']);
    setInstallationResult(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-gray-900">
            Install Packages - {instance.name}
          </h2>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-4">
          {/* Package Manager Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Package Manager
            </label>
            <select
              value={packageManager}
              onChange={(e) => setPackageManager(e.target.value)}
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              disabled={isInstalling}
            >
              <option value="auto">Auto-detect</option>
              <option value="apt">APT (Ubuntu/Debian)</option>
              <option value="yum">YUM (RHEL/CentOS)</option>
              <option value="dnf">DNF (Fedora)</option>
              <option value="apk">APK (Alpine)</option>
              <option value="pacman">Pacman (Arch)</option>
              <option value="zypper">Zypper (openSUSE)</option>
            </select>
          </div>

          {/* Package Names */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Package Names
            </label>
            {packages.map((pkg, index) => (
              <div key={index} className="flex mb-2">
                <input
                  type="text"
                  value={pkg}
                  onChange={(e) => updatePackage(index, e.target.value)}
                  placeholder="Enter package name (e.g., nginx, nodejs, python3)"
                  className="flex-1 p-2 border border-gray-300 rounded-l-md focus:ring-blue-500 focus:border-blue-500"
                  disabled={isInstalling}
                />
                <button
                  onClick={() => removePackageField(index)}
                  disabled={packages.length <= 1 || isInstalling}
                  className="px-3 py-2 bg-red-500 text-white rounded-r-md hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              onClick={addPackageField}
              disabled={isInstalling}
              className="mt-2 px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 disabled:opacity-50"
            >
              Add Package
            </button>
          </div>

          {/* Options */}
          <div className="flex items-center">
            <input
              type="checkbox"
              id="updateSystem"
              checked={updateSystem}
              onChange={(e) => setUpdateSystem(e.target.checked)}
              disabled={isInstalling}
              className="mr-2"
            />
            <label htmlFor="updateSystem" className="text-sm text-gray-700">
              Update package lists before installation
            </label>
          </div>

          {/* Installation Result */}
          {installationResult && (
            <div className="mt-4 p-4 border rounded-md">
              <h3 className="font-semibold mb-2">
                Installation Result
                <span className={`ml-2 px-2 py-1 rounded text-sm ${
                  installationResult.success ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                }`}>
                  {installationResult.success ? 'Success' : 'Failed'}
                </span>
              </h3>
              
              {installationResult.results && (
                <div className="space-y-2">
                  {installationResult.results.update && (
                    <div>
                      <h4 className="font-medium">System Update:</h4>
                      <pre className="text-xs bg-gray-100 p-2 rounded overflow-x-auto">
                        {installationResult.results.update.stdout || installationResult.results.update.stderr}
                      </pre>
                    </div>
                  )}
                  
                  {installationResult.results.install && (
                    <div>
                      <h4 className="font-medium">Package Installation:</h4>
                      <pre className="text-xs bg-gray-100 p-2 rounded overflow-x-auto max-h-32">
                        {installationResult.results.install.stdout || installationResult.results.install.stderr}
                      </pre>
                    </div>
                  )}
                </div>
              )}
              
              {installationResult.error && (
                <div className="mt-2">
                  <h4 className="font-medium text-red-800">Error:</h4>
                  <p className="text-sm text-red-600">{installationResult.error}</p>
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end space-x-3 pt-4">
            <button
              onClick={handleClose}
              disabled={isInstalling}
              className="px-4 py-2 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50"
            >
              Close
            </button>
            <button
              onClick={handleInstall}
              disabled={isInstalling}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {isInstalling ? (
                <div className="flex items-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Installing...
                </div>
              ) : (
                'Install Packages'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PackageInstallModal;
