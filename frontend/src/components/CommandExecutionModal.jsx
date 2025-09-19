import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { executeCommand } from '../utils/axios';

const CommandExecutionModal = ({ isOpen, onClose, instance }) => {
  const [command, setCommand] = useState('');
  const [workingDirectory, setWorkingDirectory] = useState('/');
  const [environment, setEnvironment] = useState({});
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionResult, setExecutionResult] = useState(null);
  const [commandHistory, setCommandHistory] = useState([
    'ls -la',
    'ps aux',
    'df -h',
    'free -h',
    'cat /etc/os-release',
    'systemctl status',
    'netstat -tulpn',
    'uname -a'
  ]);

  if (!isOpen) return null;

  const handleExecute = async () => {
    if (!command.trim()) {
      toast.error('Please enter a command');
      return;
    }

    setIsExecuting(true);
    setExecutionResult(null);

    try {
      const response = await executeCommand(instance.id, {
        command: command.trim(),
        working_directory: workingDirectory,
        environment: environment,
        timeout: 30
      });

      setExecutionResult(response.data);
      
      // Add command to history if not already present
      if (!commandHistory.includes(command.trim())) {
        setCommandHistory(prev => [command.trim(), ...prev.slice(0, 19)]); // Keep last 20 commands
      }
      
      if (response.data.success) {
        toast.success('Command executed successfully');
      } else {
        toast.warning(`Command exited with code ${response.data.exit_code}`);
      }
    } catch (error) {
      console.error('Command execution error:', error);
      const errorMessage = error.response?.data?.error || 'Failed to execute command';
      toast.error(errorMessage);
      setExecutionResult({
        success: false,
        error: errorMessage,
        command: command.trim()
      });
    } finally {
      setIsExecuting(false);
    }
  };

  const handleClose = () => {
    setCommand('');
    setExecutionResult(null);
    onClose();
  };

  const selectPresetCommand = (presetCommand) => {
    setCommand(presetCommand);
  };

  const addEnvironmentVar = () => {
    const key = prompt('Environment variable name:');
    if (key && key.trim()) {
      const value = prompt('Environment variable value:');
      setEnvironment(prev => ({
        ...prev,
        [key.trim()]: value || ''
      }));
    }
  };

  const removeEnvironmentVar = (key) => {
    setEnvironment(prev => {
      const newEnv = { ...prev };
      delete newEnv[key];
      return newEnv;
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-gray-900">
            Execute Command - {instance.name}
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Command Input Section */}
          <div className="lg:col-span-2 space-y-4">
            {/* Command Input */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Command
              </label>
              <textarea
                value={command}
                onChange={(e) => setCommand(e.target.value)}
                placeholder="Enter command to execute (e.g., ls -la, ps aux, cat /etc/os-release)"
                rows={3}
                className="w-full p-3 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                disabled={isExecuting}
              />
            </div>

            {/* Working Directory */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Working Directory
              </label>
              <input
                type="text"
                value={workingDirectory}
                onChange={(e) => setWorkingDirectory(e.target.value)}
                placeholder="/path/to/directory"
                className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                disabled={isExecuting}
              />
            </div>

            {/* Environment Variables */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  Environment Variables
                </label>
                <button
                  onClick={addEnvironmentVar}
                  disabled={isExecuting}
                  className="px-3 py-1 bg-green-500 text-white rounded text-sm hover:bg-green-600 disabled:opacity-50"
                >
                  Add
                </button>
              </div>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {Object.entries(environment).map(([key, value]) => (
                  <div key={key} className="flex items-center space-x-2">
                    <span className="text-sm font-mono bg-gray-100 px-2 py-1 rounded">
                      {key}={value}
                    </span>
                    <button
                      onClick={() => removeEnvironmentVar(key)}
                      disabled={isExecuting}
                      className="text-red-500 hover:text-red-700 disabled:opacity-50"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end space-x-3 pt-4">
              <button
                onClick={handleClose}
                disabled={isExecuting}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50"
              >
                Close
              </button>
              <button
                onClick={handleExecute}
                disabled={isExecuting || !command.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
              >
                {isExecuting ? (
                  <div className="flex items-center">
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Executing...
                  </div>
                ) : (
                  'Execute Command'
                )}
              </button>
            </div>
          </div>

          {/* Sidebar with Command History and Presets */}
          <div className="space-y-4">
            {/* Quick Commands */}
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-2">Common Commands</h3>
              <div className="space-y-1">
                {[
                  'ls -la',
                  'ps aux',
                  'df -h',
                  'free -h',
                  'cat /etc/os-release',
                  'systemctl status',
                  'netstat -tulpn',
                  'uname -a',
                  'top -n 1',
                  'whoami',
                  'pwd',
                  'cat /proc/cpuinfo | head -20',
                  'cat /proc/meminfo | head -10'
                ].map((preset) => (
                  <button
                    key={preset}
                    onClick={() => selectPresetCommand(preset)}
                    disabled={isExecuting}
                    className="w-full text-left px-2 py-1 text-xs bg-gray-100 hover:bg-gray-200 rounded font-mono disabled:opacity-50"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Command History */}
            {commandHistory.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-gray-700 mb-2">Recent Commands</h3>
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {commandHistory.map((histCmd, index) => (
                    <button
                      key={index}
                      onClick={() => selectPresetCommand(histCmd)}
                      disabled={isExecuting}
                      className="w-full text-left px-2 py-1 text-xs bg-blue-50 hover:bg-blue-100 rounded font-mono disabled:opacity-50 truncate"
                      title={histCmd}
                    >
                      {histCmd}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Execution Result */}
        {executionResult && (
          <div className="mt-6 border-t pt-4">
            <h3 className="font-semibold mb-3 flex items-center">
              Execution Result
              <span className={`ml-2 px-2 py-1 rounded text-sm ${
                executionResult.success ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}>
                {executionResult.success ? 'Success' : `Failed (Exit Code: ${executionResult.exit_code || 'Unknown'})`}
              </span>
            </h3>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Command Info */}
              <div>
                <h4 className="font-medium text-sm text-gray-700 mb-1">Command</h4>
                <pre className="text-xs bg-gray-100 p-2 rounded border font-mono">
                  {executionResult.command}
                </pre>
                {executionResult.working_directory && (
                  <>
                    <h4 className="font-medium text-sm text-gray-700 mb-1 mt-2">Working Directory</h4>
                    <pre className="text-xs bg-gray-100 p-2 rounded border font-mono">
                      {executionResult.working_directory}
                    </pre>
                  </>
                )}
              </div>

              {/* Environment */}
              {executionResult.environment && Object.keys(executionResult.environment).length > 0 && (
                <div>
                  <h4 className="font-medium text-sm text-gray-700 mb-1">Environment</h4>
                  <pre className="text-xs bg-gray-100 p-2 rounded border font-mono max-h-32 overflow-y-auto">
                    {Object.entries(executionResult.environment).map(([key, value]) => 
                      `${key}=${value}`
                    ).join('\n')}
                  </pre>
                </div>
              )}
            </div>

            {/* Output */}
            <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* STDOUT */}
              {executionResult.stdout && (
                <div>
                  <h4 className="font-medium text-sm text-green-700 mb-1">Standard Output</h4>
                  <pre className="text-xs bg-green-50 p-3 rounded border font-mono max-h-64 overflow-y-auto whitespace-pre-wrap">
                    {executionResult.stdout}
                  </pre>
                </div>
              )}

              {/* STDERR */}
              {executionResult.stderr && (
                <div>
                  <h4 className="font-medium text-sm text-red-700 mb-1">Standard Error</h4>
                  <pre className="text-xs bg-red-50 p-3 rounded border font-mono max-h-64 overflow-y-auto whitespace-pre-wrap">
                    {executionResult.stderr}
                  </pre>
                </div>
              )}
            </div>

            {/* Error Message */}
            {executionResult.error && (
              <div className="mt-4">
                <h4 className="font-medium text-sm text-red-700 mb-1">Error</h4>
                <div className="text-sm text-red-600 bg-red-50 p-3 rounded border">
                  {executionResult.error}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default CommandExecutionModal;
