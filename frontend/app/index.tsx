import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Image,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface User {
  id: string;
  name: string;
  email: string;
  user_type: string;
  profile_image?: string;
}

export default function IndexScreen() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const token = await AsyncStorage.getItem('auth_token');
      if (token) {
        // Verify token and get user data
        const response = await fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/auth/me`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const userData = await response.json();
          setUser(userData);
        } else {
          // Invalid token, remove it
          await AsyncStorage.removeItem('auth_token');
        }
      }
    } catch (error) {
      console.error('Error checking auth status:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUserTypeSelection = (userType: string) => {
    // Navigate to appropriate interface based on user type
    switch (userType) {
      case 'customer':
        router.push('/customer/home');
        break;
      case 'restaurant_owner':
        router.push('/restaurant/dashboard');
        break;
      case 'delivery_driver':
        router.push('/driver/dashboard');
        break;
      case 'admin':
        router.push('/admin/dashboard');
        break;
      default:
        router.push('/auth/login');
    }
  };

  const handleLogout = async () => {
    try {
      await AsyncStorage.removeItem('auth_token');
      setUser(null);
      Alert.alert('Success', 'You have been logged out successfully');
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading FuFre...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContainer}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.appName}>FuFre</Text>
            <Text style={styles.tagline}>Your Food, Delivered Fresh & Fast</Text>
          </View>

          {/* Hero Section */}
          <View style={styles.heroSection}>
            <Ionicons name="restaurant" size={80} color="#FF6B35" />
            <Text style={styles.heroTitle}>Welcome to FuFre</Text>
            <Text style={styles.heroSubtitle}>
              The complete food delivery ecosystem connecting customers, restaurants, and drivers
            </Text>
          </View>

          {/* User Type Selection */}
          <View style={styles.userTypeSection}>
            <Text style={styles.sectionTitle}>Join as:</Text>
            
            <TouchableOpacity
              style={[styles.userTypeCard, styles.customerCard]}
              onPress={() => router.push('/auth/login?type=customer')}
            >
              <Ionicons name="person" size={40} color="#4CAF50" />
              <Text style={styles.cardTitle}>Customer</Text>
              <Text style={styles.cardDescription}>Order delicious food from local restaurants</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.userTypeCard, styles.restaurantCard]}
              onPress={() => router.push('/auth/login?type=restaurant_owner')}
            >
              <Ionicons name="storefront" size={40} color="#FF9800" />
              <Text style={styles.cardTitle}>Restaurant Owner</Text>
              <Text style={styles.cardDescription}>Manage your restaurant and reach more customers</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.userTypeCard, styles.driverCard]}
              onPress={() => router.push('/auth/login?type=delivery_driver')}
            >
              <Ionicons name="bicycle" size={40} color="#2196F3" />
              <Text style={styles.cardTitle}>Delivery Driver</Text>
              <Text style={styles.cardDescription}>Earn money by delivering food to customers</Text>
            </TouchableOpacity>
          </View>

          {/* Features Section */}
          <View style={styles.featuresSection}>
            <Text style={styles.sectionTitle}>Why Choose FuFre?</Text>
            
            <View style={styles.featureItem}>
              <Ionicons name="flash" size={24} color="#FF6B35" />
              <Text style={styles.featureText}>Real-time order tracking</Text>
            </View>
            
            <View style={styles.featureItem}>
              <Ionicons name="card" size={24} color="#FF6B35" />
              <Text style={styles.featureText}>PIX & Card payments</Text>
            </View>
            
            <View style={styles.featureItem}>
              <Ionicons name="location" size={24} color="#FF6B35" />
              <Text style={styles.featureText}>GPS-based restaurant discovery</Text>
            </View>
            
            <View style={styles.featureItem}>
              <Ionicons name="bulb" size={24} color="#FF6B35" />
              <Text style={styles.featureText}>AI-powered food recommendations</Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // User is authenticated - show user type selector or direct navigation
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.authenticatedContainer}>
        {/* Header with user info */}
        <View style={styles.userHeader}>
          <View style={styles.userInfo}>
            {user.profile_image ? (
              <Image source={{ uri: user.profile_image }} style={styles.profileImage} />
            ) : (
              <View style={styles.profilePlaceholder}>
                <Ionicons name="person" size={40} color="#666" />
              </View>
            )}
            <View style={styles.userDetails}>
              <Text style={styles.userName}>Welcome, {user.name}!</Text>
              <Text style={styles.userEmail}>{user.email}</Text>
              <Text style={styles.userType}>Current: {user.user_type.replace('_', ' ').toUpperCase()}</Text>
            </View>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Ionicons name="log-out" size={24} color="#FF6B35" />
          </TouchableOpacity>
        </View>

        {/* Quick Access */}
        <View style={styles.quickAccess}>
          <Text style={styles.sectionTitle}>Quick Access</Text>
          
          <TouchableOpacity
            style={styles.quickAccessButton}
            onPress={() => handleUserTypeSelection(user.user_type)}
          >
            <Text style={styles.quickAccessText}>
              Go to {user.user_type.replace('_', ' ').toUpperCase()} Dashboard
            </Text>
            <Ionicons name="arrow-forward" size={24} color="white" />
          </TouchableOpacity>
        </View>

        {/* Switch User Type */}
        <View style={styles.switchTypeSection}>
          <Text style={styles.sectionTitle}>Switch Mode:</Text>
          
          <View style={styles.typeButtonsContainer}>
            <TouchableOpacity
              style={[
                styles.typeButton,
                user.user_type === 'customer' && styles.activeTypeButton
              ]}
              onPress={() => handleUserTypeSelection('customer')}
            >
              <Ionicons name="person" size={20} color={user.user_type === 'customer' ? 'white' : '#666'} />
              <Text style={[
                styles.typeButtonText,
                user.user_type === 'customer' && styles.activeTypeButtonText
              ]}>Customer</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.typeButton,
                user.user_type === 'restaurant_owner' && styles.activeTypeButton
              ]}
              onPress={() => handleUserTypeSelection('restaurant_owner')}
            >
              <Ionicons name="storefront" size={20} color={user.user_type === 'restaurant_owner' ? 'white' : '#666'} />
              <Text style={[
                styles.typeButtonText,
                user.user_type === 'restaurant_owner' && styles.activeTypeButtonText
              ]}>Restaurant</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.typeButton,
                user.user_type === 'delivery_driver' && styles.activeTypeButton
              ]}
              onPress={() => handleUserTypeSelection('delivery_driver')}
            >
              <Ionicons name="bicycle" size={20} color={user.user_type === 'delivery_driver' ? 'white' : '#666'} />
              <Text style={[
                styles.typeButtonText,
                user.user_type === 'delivery_driver' && styles.activeTypeButtonText
              ]}>Driver</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* App Info */}
        <View style={styles.appInfo}>
          <Text style={styles.appVersion}>FuFre v1.0.0</Text>
          <Text style={styles.appDescription}>Complete Food Delivery Platform</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  scrollContainer: {
    flexGrow: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 18,
    color: '#666',
  },
  header: {
    alignItems: 'center',
    paddingVertical: 30,
    backgroundColor: '#FF6B35',
  },
  appName: {
    fontSize: 36,
    fontWeight: 'bold',
    color: 'white',
  },
  tagline: {
    fontSize: 16,
    color: 'white',
    marginTop: 5,
  },
  heroSection: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 20,
  },
  heroSubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 22,
  },
  userTypeSection: {
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
  },
  userTypeCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  customerCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#4CAF50',
  },
  restaurantCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#FF9800',
  },
  driverCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#2196F3',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 10,
  },
  cardDescription: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 5,
  },
  featuresSection: {
    paddingHorizontal: 20,
    paddingBottom: 30,
    backgroundColor: '#f8f9fa',
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  featureText: {
    fontSize: 16,
    color: '#333',
    marginLeft: 15,
  },
  authenticatedContainer: {
    flex: 1,
    padding: 20,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  profileImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  profilePlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userDetails: {
    marginLeft: 15,
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  userEmail: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  userType: {
    fontSize: 12,
    color: '#FF6B35',
    marginTop: 2,
    fontWeight: '600',
  },
  logoutButton: {
    padding: 10,
  },
  quickAccess: {
    marginBottom: 30,
  },
  quickAccessButton: {
    backgroundColor: '#FF6B35',
    borderRadius: 12,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quickAccessText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  switchTypeSection: {
    marginBottom: 30,
  },
  typeButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  typeButton: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  activeTypeButton: {
    backgroundColor: '#FF6B35',
    borderColor: '#FF6B35',
  },
  typeButtonText: {
    fontSize: 12,
    color: '#666',
    marginTop: 5,
    fontWeight: '500',
  },
  activeTypeButtonText: {
    color: 'white',
  },
  appInfo: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  appVersion: {
    fontSize: 14,
    color: '#666',
  },
  appDescription: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
});