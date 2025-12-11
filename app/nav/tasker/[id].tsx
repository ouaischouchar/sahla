import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabase from '../../../config/supabaseClient';
import plumber from "../../../assets/plumber.jpg";
import p1 from "../../../assets/paint1.jpeg";
import p2 from "../../../assets/paint2.jpg";

type Tasker = {
  id: string;
  name: string | null;
  description: string | null;
  price: number | null;
  ratings: number | null;
  profile_picture: string | null;
  city?: string | null;
};

type Review = {
  id: string;
  rating: number | null;
  comment: string | null;
  client_id: string | null;
  fullName: string;
};

export default function TaskerDetails() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [tasker, setTasker] = useState<Tasker | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'info' | 'reviews'>('info');
  const [clientId, setClientId] = useState<string | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [showActions, setShowActions] = useState(false);
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);
  const [showRatingBox, setShowRatingBox] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [myReview, setMyReview] = useState<Review | null>(null);

  useEffect(() => {
    const boot = async () => {
      if (!id) {
        router.back();
        return;
      }

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const storedId = await AsyncStorage.getItem('clientId');
        if (!sessionData.session && !storedId) {
          router.replace('/client/clientLog');
          return;
        }
        if (sessionData.session?.user?.id && !storedId) {
          await AsyncStorage.setItem('clientId', sessionData.session.user.id);
          setClientId(sessionData.session.user.id);
        } else if (storedId) {
          setClientId(storedId);
        }
      } catch (err) {
        console.log('Auth check failed:', err);
      }

      fetchTasker(id);
      loadReviews(id);
    };

    boot();
  }, [id]);

  const fetchTasker = async (taskerId: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('rtasker')
        .select('id, name, description, price, ratings, profile_picture, city')
        .eq('id', taskerId)
        .maybeSingle();

      if (error) {
        console.log('Error fetching tasker by id:', error.message);
      } else {
        setTasker(data as Tasker);
      }
    } catch (err) {
      console.log('Unexpected error fetching tasker detail:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadReviews = async (taskerId: string) => {
    setLoadingReviews(true);
    try {
      const { data, error } = await supabase
        .from('rratings')
        .select('id, rating, comment, client_id, client:client_id (fullName)')
        .eq('rtasker_id', taskerId);

      if (error) {
        console.log('Error fetching reviews:', error.message);
      } else if (data) {
        const base = data.map((r: any) => ({
          id: r.id,
          rating: r.rating,
          comment: r.comment,
          client_id: r.client_id,
          fullName: r.client?.fullName || r.client?.fullname || '',
        }));
        const enriched = await resolveMissingNames(base);
        setReviews(enriched);

        const mine = enriched.find((r) => r.client_id === clientId) || null;
        setMyReview(mine);
        if (mine) {
          setRatingInput(mine.rating || 5);
          setCommentInput(mine.comment || '');
        } else {
          setSelectedReviewId(null);
        }
      }
    } catch (err) {
      console.log('Unexpected error fetching reviews:', err);
    } finally {
      setLoadingReviews(false);
    }
  };

  const submitReview = async () => {
    if (!clientId || !id) {
      Alert.alert('Not logged in', 'Please log in first.');
      return;
    }
    if (!ratingInput || ratingInput < 1) {
      Alert.alert('Rating required', 'Please select a rating.');
      return;
    }

    try {
      if (selectedReviewId) {
        const { error } = await supabase
          .from('rratings')
          .update({ rating: ratingInput, comment: commentInput })
          .eq('id', selectedReviewId);
        if (error) {
          Alert.alert('Error', error.message);
          return;
        }
        Alert.alert('Success', 'Your review was updated.');
      } else {
        const payload = {
          client_id: clientId,
          rtasker_id: id,
          rating: ratingInput,
          comment: commentInput,
        };
        const { error } = await supabase.from('rratings').upsert(payload);
        if (error) {
          Alert.alert('Error', error.message);
          return;
        }
        Alert.alert('Success', 'Your review was saved.');
      }
      setSelectedReviewId(null);
      setShowActions(false);
      loadReviews(id);
    } catch (err) {
      Alert.alert('Error', 'Unexpected error saving review.');
    }
  };

  const resolveMissingNames = async (items: Review[]) => {
    const missingIds = items
      .filter((r) => !r.fullName && r.client_id)
      .map((r) => r.client_id) as string[];
    if (!missingIds.length) return items;

    try {
      const { data, error } = await supabase
        .from('client')
        .select('id, fullName')
        .in('id', missingIds);

      if (error) {
        console.log('Error fetching client names:', error.message);
        return items;
      }

      const map: Record<string, string> = {};
      data?.forEach((row: any) => {
        if (row.id) map[row.id] = row.fullName;
      });

      return items.map((r) => ({
        ...r,
        fullName: r.fullName || (r.client_id ? map[r.client_id] : '') || 'Client',
      }));
    } catch (err) {
      console.log('Unexpected error resolving names:', err);
      return items;
    }
  };

  const deleteReview = async () => {
    if (!clientId || !id) return;
    try {
      const { error } = await supabase
        .from('rratings')
        .delete()
        .eq('client_id', clientId)
        .eq('rtasker_id', id);
      if (error) {
        Alert.alert('Error', error.message);
        return;
      }
      setCommentInput('');
      setRatingInput(5);
      setShowActions(false);
      loadReviews(id);
    } catch (err) {
      Alert.alert('Error', 'Unexpected error deleting review.');
    }
  };

  const handleLongPress = (review: Review) => {
    if (review.client_id !== clientId) return;
    setSelectedReviewId(review.id);
    setShowActions(true);
    setRatingInput(review.rating || 5);
    setCommentInput(review.comment || '');
    setShowRatingBox(true);
  };

  const priceText = tasker?.price ? `${tasker.price} USD/HOUR` : 'Price N/A';
  const ratingText = tasker?.ratings ? `${tasker.ratings} / 5` : 'No ratings';

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#0C3A2D" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{tasker?.name || 'Tasker'}</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#0C3A2D" />
        </View>
      ) : !tasker ? (
        <View style={styles.loader}>
          <Text style={{ color: '#0C3A2D' }}>Tasker not found</Text>
        </View>
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <View style={styles.heroBadge} />
            <View style={styles.heroCard}>
              <Image
                source={tasker.profile_picture ? { uri: tasker.profile_picture } : plumber}
                style={styles.avatar}
              />
              <Text style={styles.name}>{tasker.name}</Text>
              <View style={styles.ratingRow}>
                {renderStars(tasker?.ratings)}
                <Text style={styles.ratingText}>{ratingText}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={16} color="#0C3A2D" />
                <Text style={styles.metaText}>{tasker.city || 'City not provided'}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="checkmark-done-outline" size={16} color="#0C3A2D" />
                <Text style={styles.metaText}>2 similar jobs completed</Text>
              </View>

              <View style={styles.actionRow}>
                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#0C3A2D' }]}>
                  <Text style={styles.actionText}>Message</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionBtn, styles.hireBtn]}>
                  <Text style={[styles.actionText, { color: '#0C3A2D' }]}>Hire</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <View style={styles.tabRow}>
            <TouchableOpacity onPress={() => setActiveTab('info')} style={styles.tabItem}>
              <Text style={[styles.tabLabel, activeTab === 'info' && styles.tabLabelActive]}>Tasker Info</Text>
              {activeTab === 'info' && <View style={styles.tabIndicator} />}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setActiveTab('reviews')} style={styles.tabItem}>
              <Text style={[styles.tabLabel, activeTab === 'reviews' && styles.tabLabelActive]}>Reviews</Text>
              {activeTab === 'reviews' && <View style={styles.tabIndicator} />}
            </TouchableOpacity>
          </View>

          {activeTab === 'info' ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>About</Text>
              <Text style={styles.aboutText}>
                {tasker.description || 'This tasker has not provided a description yet.'}
              </Text>

              <View style={[styles.sectionHeaderRow, { marginTop: 16 }]}>
                <Text style={styles.sectionTitle}>Portfolio</Text>
                <TouchableOpacity>
                  <Text style={styles.viewAll}>View all</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.portfolioRow}>
                {[p1, p2, plumber].map((img, idx) => (
                  <Image key={idx} source={img} style={styles.portfolioImg} />
                ))}
              </View>
            </View>
          ) : (
            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Reviews</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  {loadingReviews && <ActivityIndicator size="small" color="#0C3A2D" />}
                  <TouchableOpacity
                    style={styles.rateToggle}
                    onPress={() => {
                      if (showRatingBox) {
                        setShowRatingBox(false);
                        setSelectedReviewId(null);
                        return;
                      }
                      if (myReview) {
                        setSelectedReviewId(myReview.id);
                        setRatingInput(myReview.rating || 5);
                        setCommentInput(myReview.comment || '');
                      } else {
                        setSelectedReviewId(null);
                        setRatingInput(5);
                        setCommentInput('');
                      }
                      setShowRatingBox(true);
                    }}
                  >
                    <Text style={styles.viewAll}>{showRatingBox ? 'Hide' : myReview ? 'Edit' : 'Rate'}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {showRatingBox && (
                <>
                  <View style={styles.reviewInputRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {renderStars(ratingInput, (val) => setRatingInput(val))}
                    </View>
                    <TouchableOpacity style={styles.saveBtn} onPress={submitReview}>
                      <Text style={styles.saveBtnText}>
                        {selectedReviewId ? 'Update review' : 'Save review'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <TextInput
                    style={styles.commentBox}
                    placeholder="Share your experience..."
                    multiline
                    value={commentInput}
                    onChangeText={setCommentInput}
                  />
                </>
              )}

              <View style={{ marginTop: 12 }}>
                {displayReviews(reviews, showAllReviews).map((rev) => (
                  <TouchableOpacity
                    key={rev.id}
                    style={styles.reviewCard}
                    onLongPress={() => handleLongPress(rev)}
                    activeOpacity={0.9}
                  >
                    <View style={styles.reviewHeader}>
                      <Text style={styles.reviewName}>{rev.fullName}</Text>
                      <View style={styles.reviewStars}>{renderStars(rev.rating)}</View>
                      <Ionicons name="heart-outline" size={18} color="#0C3A2D" style={{ marginLeft: 'auto' }} />
                    </View>
                    <Text style={styles.reviewText}>{rev.comment || 'No comment'}</Text>
                  </TouchableOpacity>
                ))}

                {reviews.length === 0 && !loadingReviews && (
                  <Text style={{ color: '#444', marginTop: 6 }}>No reviews yet.</Text>
                )}

                {reviews.length > 5 && !showAllReviews && (
                  <TouchableOpacity style={{ alignItems: 'center', marginTop: 8 }} onPress={() => setShowAllReviews(true)}>
                    <Text style={styles.viewAll}>View all {reviews.length} reviews ƒ+'</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
        </ScrollView>
      )}

      <Modal visible={showActions} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowActions(false)}
        >
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Manage your review</Text>
            <TouchableOpacity
              style={styles.modalBtn}
              onPress={() => {
                setShowActions(false);
                if (myReview) {
                  setSelectedReviewId(myReview.id);
                  setRatingInput(myReview.rating || 5);
                  setCommentInput(myReview.comment || '');
                }
                setShowRatingBox(true);
              }}
            >
              <Text style={styles.modalBtnText}>Update review</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#FCE8E6' }]} onPress={deleteReview}>
              <Text style={[styles.modalBtnText, { color: '#B00020' }]}>Delete review</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E6E6E6', paddingHorizontal: 16, paddingTop: 50 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#0C3A2D' },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center', marginBottom: 12 },
  heroBadge: {
    position: 'absolute',
    top: -30,
    width: 160,
    height: 60,
    borderTopLeftRadius: 80,
    borderTopRightRadius: 80,
    backgroundColor: '#0C3A2D',
  },
  heroCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  avatar: { width: 80, height: 80, borderRadius: 40, marginTop: 6, marginBottom: 8, backgroundColor: '#ccc' },
  name: { fontSize: 20, fontWeight: 'bold', color: '#0C3A2D' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 6 },
  ratingText: { color: '#0C3A2D', fontSize: 13 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  metaText: { color: '#0C3A2D', fontSize: 13 },
  price: { marginTop: 6, color: '#0C3A2D', fontWeight: '600' },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 12, width: '100%' },
  actionBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  hireBtn: { backgroundColor: '#fff', borderColor: '#0C3A2D', borderWidth: 1 },
  actionText: { color: '#fff', fontWeight: 'bold' },
  tabRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 12,
    marginBottom: 8,
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 4,
  },
  tabItem: { flex: 1, alignItems: 'center' },
  tabLabel: { color: '#4A4A4A', fontWeight: '600', paddingVertical: 6 },
  tabLabelActive: { color: '#0C3A2D' },
  tabIndicator: { height: 3, backgroundColor: '#0C3A2D', width: '50%', borderRadius: 2 },
  section: { marginTop: 10, backgroundColor: '#fff', borderRadius: 16, padding: 16 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#0C3A2D' },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  aboutText: { color: '#444', lineHeight: 20, marginTop: 8 },
  portfolioRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  portfolioImg: { width: 90, height: 70, borderRadius: 10, backgroundColor: '#ddd' },
  viewAll: { color: '#0C3A2D', fontWeight: '600' },
  reviewCard: { marginBottom: 12 },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  reviewName: { fontWeight: 'bold', color: '#0C3A2D', marginRight: 8 },
  reviewStars: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  reviewText: { color: '#444', lineHeight: 18 },
  reviewInputRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  saveBtn: { backgroundColor: '#0C3A2D', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  saveBtnText: { color: '#fff', fontWeight: 'bold' },
  commentBox: {
    borderWidth: 1,
    borderColor: '#DADADA',
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
    minHeight: 70,
    textAlignVertical: 'top',
    backgroundColor: '#fff',
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', justifyContent: 'center', paddingHorizontal: 32 },
  modalCard: { backgroundColor: '#fff', borderRadius: 12, padding: 16, gap: 10 },
  modalBtn: { backgroundColor: '#0C3A2D', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  modalBtnText: { color: '#fff', fontWeight: 'bold' },
  rateToggle: { paddingHorizontal: 10, paddingVertical: 6 },
});

const renderStars = (value?: number | null, onSelect?: (val: number) => void) => {
  const stars = Math.round(value || 0);
  return (
    <>
      {Array.from({ length: 5 }).map((_, idx) => {
        const active = idx < stars;
        return (
          <TouchableOpacity key={idx} onPress={() => onSelect && onSelect(idx + 1)} activeOpacity={onSelect ? 0.7 : 1}>
            <Ionicons
              name={active ? 'star' : 'star-outline'}
              size={14}
              color="#0C3A2D"
            />
          </TouchableOpacity>
        );
      })}
    </>
  );
};

const displayReviews = (reviews: Review[], showAll: boolean) => {
  if (showAll) return reviews;
  return reviews.slice(0, 5);
};
