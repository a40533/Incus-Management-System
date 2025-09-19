import React from "react";
import BaseHeader from "../partials/BaseHeader";
import { Link } from "react-router-dom";
import { useAuthStore } from "../../store/auth";
import { useTheme } from "../../contexts/ThemeContext";
import {
  Users,
  ArrowRight,
  Container,
  Network,
  Database,
  Monitor,
  Shield,
  BarChart3,
  Settings,
  Rocket,
  CheckCircle,
  Zap,
  Globe,
} from "lucide-react";
import { motion } from "framer-motion";

function Index() {
  const { isLoggedIn, user } = useAuthStore();
  const { isDarkMode } = useTheme();
  const currentUser = user();

  const features = [
    {
      icon: <Container className="text-blue-600" size={28} />,
      title: "Container Management",
      text: "Create, start, stop, and delete containers with an intuitive interface.",
    },
    {
      icon: <Network className="text-blue-600" size={28} />,
      title: "Network Configuration",
      text: "Configure network profiles and advanced networking tools seamlessly.",
    },
    {
      icon: <Database className="text-blue-600" size={28} />,
      title: "Package Management",
      text: "Install packages and execute scripts inside containers effortlessly.",
    },
    {
      icon: <Monitor className="text-blue-600" size={28} />,
      title: "Real-time Monitoring",
      text: "View performance metrics and health with comprehensive dashboards.",
    },
    {
      icon: <Shield className="text-blue-600" size={28} />,
      title: "Secure & Reliable",
      text: "Enterprise-grade security with OAuth 2.0 and role-based access.",
    },
    {
      icon: <BarChart3 className="text-blue-600" size={28} />,
      title: "Advanced Analytics",
      text: "Detailed reports and usage analytics to optimize your infrastructure.",
    },
  ];

  const stats = [
    { icon: <Container className="text-blue-600" size={24} />, value: "1000+", label: "Containers Managed" },
    { icon: <Users className="text-blue-600" size={24} />, value: "500+", label: "Active Users" },
    { icon: <Globe className="text-blue-600" size={24} />, value: "99.9%", label: "Uptime" },
    { icon: <Zap className="text-blue-600" size={24} />, value: "24/7", label: "Support" },
  ];

  const scrollToFeatures = () => {
    const featuresSection = document.getElementById('features-section');
    if (featuresSection) {
      featuresSection.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      <BaseHeader />

      {/* Welcome Section for Authenticated Users */}
      {isLoggedIn() && (
        <section className={`min-h-screen ${isDarkMode ? 'bg-gray-900' : 'bg-white'} flex items-center`}>
          <div className="container mx-auto px-6 py-20">
            <div className="max-w-4xl mx-auto text-center">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8 }}
                className="space-y-8"
              >
                {/* Welcome Badge */}
                <div className={`inline-flex items-center gap-2 ${isDarkMode ? 'bg-blue-900 text-blue-300' : 'bg-blue-50 text-blue-700'} px-4 py-2 rounded-full text-sm font-medium`}>
                  <CheckCircle size={16} />
                  Welcome Back
                </div>

                {/* Main Heading */}
                <h1 className={`text-5xl md:text-6xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'} leading-tight`}>
                  Hello,{" "}
                  <span className="text-blue-600">
                    {currentUser?.full_name || currentUser?.username || 'User'}
                  </span>
                </h1>

                {/* Subtitle */}
                <p className={`text-xl ${isDarkMode ? 'text-gray-300' : 'text-gray-600'} max-w-2xl mx-auto`}>
                  Ready to manage your containers? Access your dashboard and continue building.
                </p>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-4 justify-center pt-8">
                  <Link
                    to="/incus"
                    className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-8 py-3 rounded-lg transition-colors duration-200"
                  >
                    <Container size={20} />
                    Manage Instances
                    <ArrowRight size={16} />
                  </Link>
                  <Link
                    to="/incus/overview"
                    className={`inline-flex items-center justify-center gap-2 ${isDarkMode ? 'border-gray-600 hover:border-gray-500 text-gray-300' : 'border-gray-300 hover:border-gray-400 text-gray-700'} border font-medium px-8 py-3 rounded-lg transition-colors duration-200`}
                  >
                    <BarChart3 size={20} />
                    View Overview
                  </Link>
                </div>
              </motion.div>
            </div>
          </div>
        </section>
      )}

      {/* Hero Section - Only for non-authenticated users */}
      {!isLoggedIn() && (
        <section className={`min-h-screen ${isDarkMode ? 'bg-gray-900' : 'bg-white'} flex items-center`}>
          <div className="container mx-auto px-6 py-20">
            <div className="max-w-4xl mx-auto text-center">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8 }}
                className="space-y-8"
              >
                {/* Platform Badge */}
                <div className={`inline-flex items-center gap-2 ${isDarkMode ? 'bg-blue-900 text-blue-300' : 'bg-blue-50 text-blue-700'} px-4 py-2 rounded-full text-sm font-medium`}>
                  <Container size={16} />
                  Container Management Platform
                </div>
                
                {/* Main Heading */}
                <h1 className={`text-5xl md:text-6xl lg:text-7xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'} leading-tight`}>
                  Manage Linux Containers
                  <span className="block text-blue-600">with Simplicity</span>
                </h1>
                
                {/* Subtitle */}
                <p className={`text-xl ${isDarkMode ? 'text-gray-300' : 'text-gray-600'} max-w-3xl mx-auto leading-relaxed`}>
                  A powerful, intuitive platform for creating, managing, and monitoring Incus
                  containers. Streamline your DevOps workflow.
                </p>
                
                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-4 justify-center pt-8">
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-8 py-3 rounded-lg transition-colors duration-200"
                  >
                    <Users size={20} />
                    Get Started Free
                    <ArrowRight size={16} />
                  </Link>
                  <Link
                    to="/incus"
                    className={`inline-flex items-center justify-center gap-2 ${isDarkMode ? 'border-gray-600 hover:border-gray-500 text-gray-300' : 'border-gray-300 hover:border-gray-400 text-gray-700'} border font-medium px-8 py-3 rounded-lg transition-colors duration-200`}
                  >
                    <Settings size={20} />
                    Explore Features
                  </Link>
                </div>
              </motion.div>
            </div>
          </div>
        </section>
      )}

      {/* Stats Section - Only for non-authenticated users */}
      {!isLoggedIn() && (
        <section className={`py-16 ${isDarkMode ? 'bg-gray-800' : 'bg-gray-50'}`}>
          <div className="container mx-auto px-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              {stats.map((stat, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  viewport={{ once: true }}
                  className="text-center"
                >
                  <div className="flex justify-center mb-3">
                    {stat.icon}
                  </div>
                  <div className={`text-3xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'} mb-1`}>
                    {stat.value}
                  </div>
                  <div className={`${isDarkMode ? 'text-gray-400' : 'text-gray-600'} text-sm font-medium`}>
                    {stat.label}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Features Section */}
      <section id="features-section" className={`py-20 ${isDarkMode ? 'bg-gray-900' : 'bg-white'}`}>
        <div className="container mx-auto px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className={`text-4xl md:text-5xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'} mb-4`}>
              Why Choose Our Platform?
            </h2>
            <p className={`text-xl ${isDarkMode ? 'text-gray-300' : 'text-gray-600'} max-w-3xl mx-auto`}>
              Everything you need to manage containers efficiently, securely, and at scale.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                viewport={{ once: true }}
                className={`${isDarkMode ? 'bg-gray-800' : 'bg-gray-50'} rounded-xl p-8 hover:shadow-lg transition-shadow duration-300`}
              >
                <div className={`${isDarkMode ? 'bg-gray-700' : 'bg-white'} w-14 h-14 rounded-lg flex items-center justify-center mb-6 shadow-sm`}>
                  {feature.icon}
                </div>
                <h3 className={`text-xl font-semibold ${isDarkMode ? 'text-white' : 'text-gray-900'} mb-3`}>
                  {feature.title}
                </h3>
                <p className={`${isDarkMode ? 'text-gray-300' : 'text-gray-600'} leading-relaxed`}>
                  {feature.text}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gray-900 text-white">
        <div className="container mx-auto px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true }}
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-6">
              {isLoggedIn() ? 'Ready to Get Started?' : 'Ready to Get Started?'}
            </h2>
            <p className="text-xl text-gray-300 mb-8 max-w-3xl mx-auto">
              {isLoggedIn() 
                ? 'Access your container management dashboard and continue building.'
                : 'Join thousands of developers who trust our platform for container management.'
              }
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              {isLoggedIn() ? (
                <Link
                  to="/incus"
                  className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-8 py-3 rounded-lg transition-colors duration-200"
                >
                  <Rocket size={20} />
                  Go to Dashboard
                  <ArrowRight size={16} />
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-8 py-3 rounded-lg transition-colors duration-200"
                  >
                    <Users size={20} />
                    Create Account
                    <ArrowRight size={16} />
                  </Link>
                  <Link
                    to="/incus"
                    className="inline-flex items-center justify-center gap-2 border border-gray-600 hover:border-gray-500 text-white font-medium px-8 py-3 rounded-lg transition-colors duration-200"
                  >
                    <Settings size={20} />
                    Explore Features
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        </div>
      </section>
    </>
  );
}

export default Index;