import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

interface Restaurant {
  id: string;
  name: string;
  description: string;
  cuisine_type: string;
  rating: number;
  delivery_fee: number;
  estimated_delivery_time: number;
  profile_image?: string;
  distance?: number;
  is_open: boolean;
}

export default function CustomerHomeScreen() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState('all');
  const [userLocation, setUserLocation] = useState<Location.LocationObject | null>(null);

  const cuisineTypes = [
    { key: 'all', label: 'All', icon: 'restaurant' },
    { key: 'brazilian', label: 'Brazilian', icon: 'leaf' },
    { key: 'italian', label: 'Italian', icon: 'pizza' },
    { key: 'japanese', label: 'Japanese', icon: 'fish' },
    { key: 'american', label: 'American', icon: 'fast-food' },
    { key: 'mexican', label: 'Mexican', icon: 'nutrition' },
  ];

  useEffect(() => {
    loadRestaurants();
    getCurrentLocation();
  }, []);

  const getCurrentLocation = async () => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Location permission is required to find nearby restaurants');
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      setUserLocation(location);
      
      // Update user location on backend
      const token = await AsyncStorage.getItem('auth_token');
      if (token) {
        await fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/users/location`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          }),
        });
      }
    } catch (error) {
      console.error('Error getting location:', error);
    }
  };

  const loadRestaurants = async () => {
    try {
      const token = await AsyncStorage.getItem('auth_token');
      if (!token) {
        router.replace('/auth/login');
        return;
      }

      const params = new URLSearchParams();
      if (userLocation) {
        params.append('latitude', userLocation.coords.latitude.toString());
        params.append('longitude', userLocation.coords.longitude.toString());
        params.append('radius', '10'); // 10km radius
      }
      if (selectedCuisine !== 'all') {
        params.append('cuisine_type', selectedCuisine);
      }
      if (searchQuery) {
        params.append('search', searchQuery);
      }

      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_URL}/api/restaurants?${params.toString()}`
      );

      if (response.ok) {
        const data = await response.json();
        setRestaurants(data.restaurants);
      } else {
        Alert.alert('Error', 'Failed to load restaurants');
      }
    } catch (error) {
      console.error('Error loading restaurants:', error);
      Alert.alert('Error', 'Something went wrong while loading restaurants');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadRestaurants();
  };

  const handleSearch = () => {
    setLoading(true);
    loadRestaurants();
  };

  const handleCuisineSelect = (cuisine: string) => {
    setSelectedCuisine(cuisine);
    setLoading(true);
    loadRestaurants();
  };

  const handleRestaurantPress = (restaurant: Restaurant) => {
    router.push(`/customer/restaurant/${restaurant.id}`);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="menu" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>FuFre</Text>
          <TouchableOpacity onPress={() => router.push('/customer/profile')}>
            <Ionicons name="person-circle" size={28} color="#FF6B35" />
          </TouchableOpacity>
        </View>

        <View style={styles.locationRow}>
          <Ionicons name="location" size={16} color="#FF6B35" />
          <Text style={styles.locationText}>
            {userLocation ? 'Current location' : 'Getting location...'}
          </Text>
          <TouchableOpacity onPress={getCurrentLocation}>
            <Ionicons name="refresh" size={16} color="#666" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={20} color="#666" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search restaurants, food..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearch}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => {
                setSearchQuery('');
                handleSearch();
              }}>
                <Ionicons name="close-circle" size={20} color="#666" />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Cuisine Filter */}
        <View style={styles.cuisineFilter}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {cuisineTypes.map((cuisine) => (
              <TouchableOpacity
                key={cuisine.key}
                style={[
                  styles.cuisineButton,
                  selectedCuisine === cuisine.key && styles.selectedCuisineButton,
                ]}
                onPress={() => handleCuisineSelect(cuisine.key)}
              >
                <Ionicons
                  name={cuisine.icon as any}
                  size={20}
                  color={selectedCuisine === cuisine.key ? 'white' : '#666'}
                />
                <Text
                  style={[
                    styles.cuisineButtonText,
                    selectedCuisine === cuisine.key && styles.selectedCuisineButtonText,
                  ]}
                >
                  {cuisine.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.quickActionButton}>
            <Ionicons name="flash" size={24} color="#FF6B35" />
            <Text style={styles.quickActionText}>Fast Delivery</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickActionButton}>
            <Ionicons name="star" size={24} color="#FF6B35" />
            <Text style={styles.quickActionText}>Top Rated</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickActionButton}>
            <Ionicons name="pricetag" size={24} color="#FF6B35" />
            <Text style={styles.quickActionText}>Deals</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickActionButton}>
            <Ionicons name="heart" size={24} color="#FF6B35" />
            <Text style={styles.quickActionText}>Favorites</Text>
          </TouchableOpacity>
        </View>

        {/* Restaurants List */}
        <View style={styles.restaurantsSection}>
          <Text style={styles.sectionTitle}>
            {searchQuery ? `Results for "${searchQuery}"` : 'Restaurants near you'}
          </Text>
          
          {loading ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Finding restaurants...</Text>
            </View>
          ) : restaurants.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="restaurant" size={48} color="#ccc" />
              <Text style={styles.emptyText}>No restaurants found</Text>
              <Text style={styles.emptySubtext}>Try adjusting your search or location</Text>
            </View>
          ) : (
            restaurants.map((restaurant) => (
              <TouchableOpacity
                key={restaurant.id}
                style={styles.restaurantCard}
                onPress={() => handleRestaurantPress(restaurant)}
              >
                <View style={styles.restaurantImage}>
                  {restaurant.profile_image ? (
                    <Image source={{ uri: restaurant.profile_image }} style={styles.image} />
                  ) : (
                    <View style={styles.placeholderImage}>
                      <Ionicons name="restaurant" size={40} color="#ccc" />
                    </View>
                  )}
                  {!restaurant.is_open && (
                    <View style={styles.closedOverlay}>
                      <Text style={styles.closedText}>Closed</Text>
                    </View>
                  )}
                </View>

                <View style={styles.restaurantInfo}>
                  <Text style={styles.restaurantName}>{restaurant.name}</Text>
                  <Text style={styles.restaurantDescription} numberOfLines={1}>
                    {restaurant.description}
                  </Text>
                  <Text style={styles.cuisineType}>{restaurant.cuisine_type}</Text>

                  <View style={styles.restaurantMeta}>
                    <View style={styles.rating}>
                      <Ionicons name="star" size={14} color="#FFD700" />
                      <Text style={styles.ratingText}>{restaurant.rating.toFixed(1)}</Text>
                    </View>
                    
                    <View style={styles.metaItem}>
                      <Ionicons name="time" size={14} color="#666" />
                      <Text style={styles.metaText}>{restaurant.estimated_delivery_time} min</Text>
                    </View>
                    
                    <View style={styles.metaItem}>
                      <Ionicons name="car" size={14} color="#666" />
                      <Text style={styles.metaText}>R$ {restaurant.delivery_fee.toFixed(2)}</Text>
                    </View>
                    
                    {restaurant.distance && (
                      <View style={styles.metaItem}>
                        <Ionicons name="location" size={14} color="#666" />
                        <Text style={styles.metaText}>{restaurant.distance.toFixed(1)} km</Text>
                      </View>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    backgroundColor: 'white',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FF6B35',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 5,
    flex: 1,
  },
  content: {
    flex: 1,
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    marginLeft: 10,
    color: '#333',
  },
  cuisineFilter: {
    paddingVertical: 10,
    paddingLeft: 20,
  },
  cuisineButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  selectedCuisineButton: {
    backgroundColor: '#FF6B35',
    borderColor: '#FF6B35',
  },
  cuisineButtonText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 5,
    fontWeight: '500',
  },
  selectedCuisineButtonText: {
    color: 'white',
  },
  quickActions: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 15,
    justifyContent: 'space-between',
  },
  quickActionButton: {
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    flex: 1,
    marginHorizontal: 5,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  quickActionText: {
    fontSize: 12,
    color: '#333',
    marginTop: 5,
    textAlign: 'center',
  },
  restaurantsSection: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    color: '#666',
    marginTop: 15,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 5,
  },
  restaurantCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    marginBottom: 15,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  restaurantImage: {
    position: 'relative',
  },
  image: {
    width: '100%',
    height: 160,
    resizeMode: 'cover',
  },
  placeholderImage: {
    width: '100%',
    height: 160,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closedOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closedText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  restaurantInfo: {
    padding: 15,
  },
  restaurantName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  restaurantDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  cuisineType: {
    fontSize: 12,
    color: '#FF6B35',
    fontWeight: '500',
    marginBottom: 10,
  },
  restaurantMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 15,
  },
  ratingText: {
    fontSize: 14,
    color: '#333',
    marginLeft: 3,
    fontWeight: '500',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 15,
  },
  metaText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 3,
  },
});