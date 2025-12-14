import React, { useCallback, useEffect, useState } from 'react';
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
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabase from '../../../config/supabaseClient';
import plumber from "../../../assets/plumber.jpg";
import p1 from "../../../assets/paint1.jpeg";
import p2 from "../../../assets/paint2.jpg";
import logo2 from "../../../assets/logo2.png";

type Tasker = {
  id: string;
  name: string | null;
  description: string | null;
  price: number | null;
  ratings: number | null;
  profile_picture: string | null;
  city?: string | null;
  category?: string | null;
  email?: string | null;
  phone?: string | null;
  source: 'tasker' | 'rtasker';
};

type Review = {
  id: string;
  rating: number | null;
  comment: string | null;
  client_id: string | null;
  fullName: string;
};

type TaskerPost = {
  id: string;
  title: string;
  description: string;
  imageUrl: string | null;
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
  const [taskerPosts, setTaskerPosts] = useState<TaskerPost[]>([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [startingConversation, setStartingConversation] = useState(false);
  const [conversationTaskerId, setConversationTaskerId] = useState<string | null>(null);
  const [avgRating, setAvgRating] = useState<number | null>(null);
  const [showBooking, setShowBooking] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const ensureClient = useCallback(async (): Promise<string | null> => {
    if (clientId) return clientId;
    try {
      const cached = await AsyncStorage.getItem('clientId');
      if (cached) {
        setClientId(cached);
        return cached;
      }
      const { data } = await supabase.auth.getSession();
      const sessionId = data.session?.user?.id ?? null;
      if (sessionId) {
        await AsyncStorage.setItem('clientId', sessionId);
        setClientId(sessionId);
        return sessionId;
      }
      router.replace('/client/clientLog');
      return null;
    } catch (err) {
      console.log('ensureClient error:', err);
      router.replace('/client/clientLog');
      return null;
    }
  }, [clientId, router]);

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

    const source = await fetchTasker(id);
    await loadTaskerPosts(id);
      if (source) {
        loadReviews(id, source);
      } else {
        setReviews([]);
        setMyReview(null);
        setAvgRating(null);
      }
  };

  boot();
}, [id]);

  const resolveTaskerPostImage = (value: string | null) => {
    if (!value) return null;
    const trimmed = value.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    const withoutBase = trimmed
      .replace(/^https?:\/\/[^/]+\/storage\/v1\/object\/public\/post\//i, '')
      .replace(/^post\//i, '')
      .replace(/^\/+/, '');
    const { data } = supabase.storage.from('post').getPublicUrl(withoutBase);
    return data?.publicUrl ?? trimmed;
  };

  const fetchTasker = async (taskerId: string): Promise<'tasker' | 'rtasker' | null> => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('rtasker')
        .select('id, name, description, price, ratings, profile_picture, city, category, email, phone')
        .eq('id', taskerId)
        .maybeSingle();

      if (data) {
        setTasker({ ...(data as any), source: 'rtasker' });
        const { data: baseTasker, error: baseError } = await supabase
          .from('tasker')
          .select('id')
          .eq('id', taskerId)
          .maybeSingle();

        if (baseTasker?.id) {
          setConversationTaskerId(baseTasker.id);
        } else {
          setConversationTaskerId(null);
        }
        if (baseError) console.log('tasker lookup for conversation failed:', baseError.message);
        return 'rtasker';
      }
      if (error) console.log('rtasker fetch error:', error.message);

      const { data: fallback, error: fallbackError } = await supabase
        .from('tasker')
        .select('id, name, description, ratings, profile_picture, category, email, phone, city')
        .eq('id', taskerId)
        .maybeSingle();

      if (fallback) {
        setTasker({
          id: fallback.id,
          name: fallback.name,
          description: fallback.description,
          price: null,
          ratings: fallback.ratings ?? null,
          profile_picture: fallback.profile_picture,
          city: fallback.city ?? null,
          category: fallback.category ?? null,
          email: fallback.email ?? null,
          phone: fallback.phone ?? null,
          source: 'tasker',
        });
        setConversationTaskerId(fallback.id);
        return 'tasker';
      }
      if (fallbackError) console.log('tasker fetch error:', fallbackError.message);

      setTasker(null);
      return null;
    } catch (err) {
      console.log('Unexpected error fetching tasker detail:', err);
      setTasker(null);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const loadTaskerPosts = async (taskerId: string) => {
    setPostsLoading(true);
    try {
      const { data, error } = await supabase
        .from('taskerpost')
        .select('id, title, description, pictures')
        .eq('tasker_id', taskerId)
        .order('id', { ascending: false });

      if (error) {
        console.log('Tasker posts fetch error:', error.message);
        setTaskerPosts([]);
        return;
      }

      const mapped =
        data?.map((item) => ({
          id: item.id,
          title: item.title || 'Tasker post',
          description: item.description || '',
          imageUrl: resolveTaskerPostImage(item.pictures ?? null),
        })) ?? [];
      setTaskerPosts(mapped);
    } catch (err) {
      console.log('Tasker posts fetch exception:', err);
      setTaskerPosts([]);
    } finally {
      setPostsLoading(false);
    }
  };

  const getReviewTableConfig = (source: 'tasker' | 'rtasker') => {
    if (source === 'rtasker') {
      return { table: 'rratings', foreignKey: 'rtasker_id' };
    }
    return { table: 'ratings', foreignKey: 'tasker_id' };
  };

  const loadReviews = async (taskerId: string, source: 'tasker' | 'rtasker') => {
    setLoadingReviews(true);
    try {
      const { table, foreignKey } = getReviewTableConfig(source);
      const { data, error } = await supabase
        .from(table)
        .select('id, rating, comment, client_id, client:client_id (fullName)')
        .eq(foreignKey, taskerId);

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

        if (enriched.length) {
          const avg =
            enriched.reduce((sum, r) => sum + (r.rating || 0), 0) / enriched.length;
          setAvgRating(Number(avg.toFixed(1)));
        } else {
          setAvgRating(null);
        }
      }
    } catch (err) {
      console.log('Unexpected error fetching reviews:', err);
      setAvgRating(null);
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
      const source = tasker?.source || 'tasker';
      const { table, foreignKey } = getReviewTableConfig(source);
      if (selectedReviewId) {
        const { error } = await supabase
          .from(table)
          .update({ rating: ratingInput, comment: commentInput })
          .eq('id', selectedReviewId);
        if (error) {
          Alert.alert('Error', error.message);
          return;
        }
        Alert.alert('Success', 'Your review was updated.');
      } else {
        const payload: Record<string, any> = {
          client_id: clientId,
          rating: ratingInput,
          comment: commentInput,
        };
        payload[foreignKey] = id;
        const { error } = await supabase.from(table).upsert(payload);
        if (error) {
          Alert.alert('Error', error.message);
          return;
        }
        Alert.alert('Success', 'Your review was saved.');
      }
      setSelectedReviewId(null);
      setShowActions(false);
      loadReviews(id, source);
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
      const source = tasker?.source || 'tasker';
      const { table, foreignKey } = getReviewTableConfig(source);
      const { error } = await supabase
        .from(table)
        .delete()
        .eq('client_id', clientId)
        .eq(foreignKey, id);
      if (error) {
        Alert.alert('Error', error.message);
        return;
      }
      setCommentInput('');
      setRatingInput(5);
      setShowActions(false);
      loadReviews(id, source);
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
  const ratingValue = avgRating ?? tasker?.ratings ?? null;
  const ratingText = ratingValue ? `${ratingValue.toFixed(1)} / 5` : 'No ratings';
  const bookingPrice = Number(tasker?.price ?? 0);
  const bookingCity = tasker?.city || 'City not provided';
  const bookingDateText = new Date().toLocaleDateString();
  const bookingTimeText = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const startConversation = async () => {
    const targetTaskerId = conversationTaskerId ?? tasker?.id;
    if (!targetTaskerId) {
      Alert.alert('Unavailable', 'This tasker has not completed registration yet.');
      return;
    }
    const cId = clientId ?? (await ensureClient());
    if (!cId) return;
    setStartingConversation(true);
    try {
      const { data: existing, error } = await supabase
        .from('conversations')
        .select('id')
        .eq('client_id', cId)
        .eq('tasker_id', targetTaskerId)
        .maybeSingle();

      if (error) {
        console.log('Conversation lookup error:', error.message);
        Alert.alert('Error', 'Unable to start conversation.');
        setStartingConversation(false);
        return;
      }

      let conversationId = existing?.id;
      if (!conversationId) {
        const { data: inserted, error: insertError } = await supabase
          .from('conversations')
          .insert([{ client_id: cId, tasker_id: targetTaskerId }])
          .select('id')
          .single();

        if (insertError) {
          console.log('Conversation insert error:', insertError.message);
          Alert.alert('Error', 'Unable to start conversation.');
          setStartingConversation(false);
          return;
        }
        conversationId = inserted?.id ?? null;
      }

      if (conversationId) {
        router.push({
          pathname: '/messengerie/[id]',
          params: { id: conversationId, title: tasker.name || 'Tasker' },
        });
      } else {
        Alert.alert('Error', 'Unable to open conversation.');
      }
    } catch (err) {
      console.log('Conversation start exception:', err);
      Alert.alert('Error', 'Unable to start conversation.');
    } finally {
      setStartingConversation(false);
    }
  };

  const handleHirePress = () => {
    if (!conversationTaskerId) {
      Alert.alert('Unavailable', 'This tasker has not completed registration yet.');
      return;
    }
    setShowBooking(true);
  };

  const handleConfirmBooking = async () => {
    const cId = clientId ?? (await ensureClient());
    if (!cId) return;
    if (!conversationTaskerId) {
      Alert.alert('Unavailable', 'This tasker has not completed registration yet.');
      return;
    }
    setBookingLoading(true);
    try {
      const { data, error } = await supabase
        .from('historique')
        .insert([
          {
            tasker_id: conversationTaskerId,
            client_id: cId,
            tasker_name: tasker?.name ?? '',
            tasker_city: tasker?.city ?? tasker?.category ?? '',
            tasker_price: Number(tasker?.price ?? 0),
          },
        ])
        .select('id')
        .single();

      if (error || !data) {
        console.log('historique insert error:', error);
        Alert.alert('Error', 'Unable to create booking.');
        return;
      }

      setShowBooking(false);
      router.push({
        pathname: '/payment',
        params: {
          bookingId: data.id,
          taskerId: conversationTaskerId,
          amount: String(tasker?.price ?? 0),
        },
      });
    } catch (err) {
      console.log('booking error:', err);
      Alert.alert('Error', 'Unable to create booking.');
    } finally {
      setBookingLoading(false);
    }
  };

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
                {renderStars(ratingValue)}
                <Text style={styles.ratingText}>{ratingText}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={16} color="#0C3A2D" />
                <Text style={styles.metaText}>{tasker.city || 'City not provided'}</Text>
              </View>
              {tasker.email ? (
                <TouchableOpacity
                  style={styles.metaRow}
                  onPress={() => Linking.openURL(`mailto:${tasker.email}`)}
                >
                  <Ionicons name="mail-outline" size={16} color="#0C3A2D" />
                  <Text style={[styles.metaText, styles.linkText]}>{tasker.email}</Text>
                </TouchableOpacity>
              ) : null}
              {tasker.phone ? (
                <TouchableOpacity
                  style={styles.metaRow}
                  onPress={() => Linking.openURL(`tel:${tasker.phone}`)}
                >
                  <Ionicons name="call-outline" size={16} color="#0C3A2D" />
                  <Text style={[styles.metaText, styles.linkText]}>{tasker.phone}</Text>
                </TouchableOpacity>
              ) : null}
              <View style={styles.metaRow}>
                <Ionicons name="checkmark-done-outline" size={16} color="#0C3A2D" />
                <Text style={styles.metaText}>2 similar jobs completed</Text>
              </View>

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#0C3A2D' }]}
                  onPress={startConversation}
                  disabled={startingConversation}
                >
                  {startingConversation ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.actionText}>Message</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.hireBtn]}
                  onPress={handleHirePress}
                >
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
              <View style={[styles.sectionHeaderRow, { marginTop: 20 }]}>
                <Text style={styles.sectionTitle}>Posts</Text>
                {taskerPosts.length > 0 && (
                  <Text style={styles.viewAll}>{taskerPosts.length} posts</Text>
                )}
              </View>
              {postsLoading ? (
                <View style={styles.postsLoading}>
                  <ActivityIndicator color="#0C3A2D" />
                  <Text style={styles.postsLoadingText}>Loading posts...</Text>
                </View>
              ) : taskerPosts.length === 0 ? (
                <Text style={styles.postsEmpty}>No posts yet.</Text>
              ) : (
                taskerPosts.map((post) => (
                  <View key={post.id} style={styles.postCard}>
                    {post.imageUrl ? (
                      <Image source={{ uri: post.imageUrl }} style={styles.postImageLarge} />
                    ) : (
                      <View style={[styles.postImageLarge, styles.postImagePlaceholder]}>
                        <Ionicons name="image-outline" size={28} color="#9CA3AF" />
                      </View>
                    )}
                    <Text style={styles.postTitleText}>{post.title}</Text>
                    <Text style={styles.postDescText}>{post.description}</Text>
                  </View>
                ))
              )}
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

      <Modal visible={showBooking} transparent animationType="slide">
        <View style={styles.bookingOverlay}>
          <View style={styles.bookingCard}>
            <Image source={logo2} style={styles.bookingLogo} />
            <Text style={styles.sectionTitle}>Service Details</Text>

            <View style={styles.bookingRow}>
              <Text style={styles.bookingLabel}>Tasker</Text>
              <Text style={styles.bookingValue}>{tasker?.name || 'Unknown'}</Text>
            </View>
            <View style={styles.bookingRow}>
              <Text style={styles.bookingLabel}>City</Text>
              <Text style={styles.bookingValue}>{bookingCity}</Text>
            </View>
            <View style={styles.bookingRow}>
              <Text style={styles.bookingLabel}>Date</Text>
              <Text style={styles.bookingValue}>{bookingDateText}</Text>
            </View>
            <View style={styles.bookingRow}>
              <Text style={styles.bookingLabel}>Time</Text>
              <Text style={styles.bookingValue}>{bookingTimeText}</Text>
            </View>
            <View style={styles.bookingRow}>
              <Text style={styles.bookingLabel}>Total</Text>
              <Text style={styles.bookingValue}>
                {bookingPrice > 0 ? `${bookingPrice.toFixed(2)} DA` : 'Quoted after chat'}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={handleConfirmBooking}
              disabled={bookingLoading}
            >
              {bookingLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.confirmText}>CONFIRM</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowBooking(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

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
  linkText: { textDecorationLine: 'underline' },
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
  postsLoading: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  postsLoadingText: { color: '#0C3A2D', fontWeight: '600' },
  postsEmpty: { color: '#6B7280', marginTop: 10 },
  postCard: { marginTop: 12, backgroundColor: '#F9FAFB', borderRadius: 12, padding: 10 },
  postImageLarge: { width: '100%', height: 180, borderRadius: 12, backgroundColor: '#E5E7EB' },
  postImagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  postTitleText: { fontWeight: '700', color: '#0C3A2D', marginTop: 10 },
  postDescText: { color: '#4B5563', marginTop: 4 },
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
  bookingOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'flex-end',
  },
  bookingCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
  },
  bookingLogo: { width: 56, height: 56, alignSelf: 'center', marginBottom: 16 },
  bookingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  bookingLabel: { color: '#6B7280', fontWeight: '600' },
  bookingValue: { color: '#0C3A2D', fontWeight: '700' },
  confirmBtn: {
    marginTop: 24,
    backgroundColor: '#0C3A2D',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  confirmText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  cancelBtn: { marginTop: 12, alignItems: 'center' },
  cancelText: { color: '#0C3A2D', fontWeight: '600' },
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
