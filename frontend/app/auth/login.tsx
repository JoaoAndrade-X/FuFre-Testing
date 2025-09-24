import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Google from 'expo-auth-session/providers/google';
import * as AuthSession from 'expo-auth-session';

export default function LoginScreen() {
  const { type } = useLocalSearchParams();
  const [loading, setLoading] = useState(false);
  const [userType, setUserType] = useState(type as string || 'customer');

  // Google OAuth configuration
  const [request, response, promptAsync] = Google.useAuthRequest({
    clientId: '242266245883-3sf3cpbf34hh3lk58jg5mlmm4cmnhl69.apps.googleusercontent.com', // Replace with your actual client ID
    scopes: ['openid', 'profile', 'email'],
  });

  useEffect(() => {
    if (response?.type === 'success') {
      handleGoogleSuccess(response);
    } else if (response?.type === 'error') {
      console.error('Google Auth Error:', response.error);
      Alert.alert('Authentication Error', 'Failed to authenticate with Google');
    }
  }, [response]);

  const handleGoogleSuccess = async (authResponse: any) => {
    setLoading(true);
    try {
      // Get user info from Google
      const userInfoResponse = await fetch(
        `https://www.googleapis.com/oauth2/v1/userinfo?access_token=${authResponse.authentication?.accessToken}`,
        {
          headers: { Authorization: `Bearer ${authResponse.authentication?.accessToken}` },
        }
      );

      const userInfo = await userInfoResponse.json();

      // Send to our backend
      const response = await fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/auth/social-login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: userInfo.email,
          provider: 'google',
          provider_id: userInfo.id,
          name: userInfo.name,
          profile_image: userInfo.picture,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        await AsyncStorage.setItem('auth_token', data.access_token);
        
        Alert.alert('Success', 'Logged in successfully!');
        
        // Navigate based on user type
        switch (userType) {
          case 'customer':
            router.replace('/customer/home');
            break;
          case 'restaurant_owner':
            router.replace('/restaurant/dashboard');
            break;
          case 'delivery_driver':
            router.replace('/driver/dashboard');
            break;
          default:
            router.replace('/');
        }
      } else {
        const errorData = await response.json();
        Alert.alert('Login Failed', errorData.detail || 'Authentication failed');
      }
    } catch (error) {
      console.error('Login error:', error);
      Alert.alert('Error', 'Something went wrong during login');
    } finally {
      setLoading(false);
    }
  };

  const handleFacebookLogin = async () => {
    Alert.alert('Coming Soon', 'Facebook login will be available soon!');
  };

  const handleGoogleLogin = async () => {
    if (!request) {
      Alert.alert('Error', 'Google authentication is not ready');
      return;
    }
    await promptAsync();
  };

  const getUserTypeInfo = () => {
    switch (userType) {
      case 'customer':
        return {
          title: 'Customer Login',
          description: 'Order delicious food from your favorite restaurants',
          icon: 'person',
          color: '#4CAF50',
        };
      case 'restaurant_owner':
        return {
          title: 'Restaurant Owner Login',
          description: 'Manage your restaurant and grow your business',
          icon: 'storefront',
          color: '#FF9800',
        };
      case 'delivery_driver':
        return {
          title: 'Delivery Driver Login',
          description: 'Start earning by delivering food to customers',
          icon: 'bicycle',
          color: '#2196F3',
        };
      default:
        return {
          title: 'Login to FuFre',
          description: 'Join the food delivery revolution',
          icon: 'restaurant',
          color: '#FF6B35',
        };
    }
  };

  const typeInfo = getUserTypeInfo();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.appName}>FuFre</Text>
        </View>

        {/* User Type Info */}
        <View style={[styles.userTypeHeader, { backgroundColor: typeInfo.color }]}>
          <Ionicons name={typeInfo.icon as any} size={60} color="white" />
          <Text style={styles.userTypeTitle}>{typeInfo.title}</Text>
          <Text style={styles.userTypeDescription}>{typeInfo.description}</Text>
        </View>

        {/* User Type Selector */}
        <View style={styles.userTypeSelector}>
          <Text style={styles.selectorLabel}>Joining as:</Text>
          <View style={styles.typeButtons}>
            <TouchableOpacity
              style={[
                styles.typeButton,
                userType === 'customer' && styles.activeTypeButton,
              ]}
              onPress={() => setUserType('customer')}
            >
              <Text
                style={[
                  styles.typeButtonText,
                  userType === 'customer' && styles.activeTypeButtonText,
                ]}
              >
                Customer
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.typeButton,
                userType === 'restaurant_owner' && styles.activeTypeButton,
              ]}
              onPress={() => setUserType('restaurant_owner')}
            >
              <Text
                style={[
                  styles.typeButtonText,
                  userType === 'restaurant_owner' && styles.activeTypeButtonText,
                ]}
              >
                Restaurant
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.typeButton,
                userType === 'delivery_driver' && styles.activeTypeButton,
              ]}
              onPress={() => setUserType('delivery_driver')}
            >
              <Text
                style={[
                  styles.typeButtonText,
                  userType === 'delivery_driver' && styles.activeTypeButtonText,
                ]}
              >
                Driver
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Login Buttons */}
        <View style={styles.loginButtons}>
          <TouchableOpacity
            style={styles.googleButton}
            onPress={handleGoogleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="white" />
            ) : (
              <>
                <Ionicons name="logo-google" size={24} color="white" />
                <Text style={styles.buttonText}>Continue with Google</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.facebookButton}
            onPress={handleFacebookLogin}
            disabled={loading}
          >
            <Ionicons name="logo-facebook" size={24} color="white" />
            <Text style={styles.buttonText}>Continue with Facebook</Text>
          </TouchableOpacity>
        </View>

        {/* Features */}
        <View style={styles.features}>
          <View style={styles.featureItem}>
            <Ionicons name="shield-checkmark" size={20} color="#4CAF50" />
            <Text style={styles.featureText}>Secure & Safe</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="flash" size={20} color="#4CAF50" />
            <Text style={styles.featureText}>Fast Delivery</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="card" size={20} color="#4CAF50" />
            <Text style={styles.featureText}>Easy Payments</Text>
          </View>
        </View>

        {/* Terms */}
        <Text style={styles.termsText}>
          By continuing, you agree to our Terms of Service and Privacy Policy
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 30,
  },
  backButton: {
    padding: 10,
    marginRight: 10,
  },
  appName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FF6B35',
  },
  userTypeHeader: {
    alignItems: 'center',
    padding: 30,
    borderRadius: 16,
    marginBottom: 30,
  },
  userTypeTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
    marginTop: 15,
  },
  userTypeDescription: {
    fontSize: 16,
    color: 'white',
    textAlign: 'center',
    marginTop: 8,
    opacity: 0.9,
  },
  userTypeSelector: {
    marginBottom: 30,
  },
  selectorLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
  },
  typeButtons: {
    flexDirection: 'row',
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 4,
  },
  typeButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 6,
  },
  activeTypeButton: {
    backgroundColor: '#FF6B35',
  },
  typeButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  activeTypeButtonText: {
    color: 'white',
  },
  loginButtons: {
    marginBottom: 30,
  },
  googleButton: {
    backgroundColor: '#DB4437',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 15,
  },
  facebookButton: {
    backgroundColor: '#4267B2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
    marginLeft: 10,
  },
  features: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 30,
  },
  featureItem: {
    alignItems: 'center',
  },
  featureText: {
    fontSize: 12,
    color: '#666',
    marginTop: 5,
  },
  termsText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    lineHeight: 18,
  },
});