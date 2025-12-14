import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import supabase from '../../config/supabaseClient';
import logo2 from '../../assets/logo2.png';

export default function PaymentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    taskerId?: string | string[];
    bookingId?: string | string[];
    amount?: string | string[];
  }>();

  const taskerId = typeof params.taskerId === 'string' ? params.taskerId : undefined;
  const bookingId = typeof params.bookingId === 'string' ? params.bookingId : undefined;
  const defaultAmount = typeof params.amount === 'string' ? params.amount : '';

  const [clientNumber, setClientNumber] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [taskerCardNumber, setTaskerCardNumber] = useState('');
  const [amountInput, setAmountInput] = useState(defaultAmount);
  const [processing, setProcessing] = useState(false);

  const handlePayment = async () => {
    if (!taskerId) {
      Alert.alert('Error', 'Tasker information missing.');
      return;
    }
    const trimmedTaskerNumber = taskerCardNumber.trim();
    if (trimmedTaskerNumber.length !== 8) {
      Alert.alert('Invalid card', 'Enter the tasker 8-digit BaridiMob number.');
      return;
    }
    const trimmedNumber = clientNumber.trim();
    if (trimmedNumber.length !== 8) {
      Alert.alert('Invalid card', 'Enter your 8-digit BaridiMob number.');
      return;
    }
    if (!clientSecret.trim()) {
      Alert.alert('Missing info', 'Enter your secret number.');
      return;
    }
    const payAmount = Number(amountInput);
    if (!payAmount || payAmount <= 0) {
      Alert.alert('Invalid amount', 'Enter a valid payment amount.');
      return;
    }

    setProcessing(true);
    try {
      const { data: clientCard, error: clientError } = await supabase
        .from('baridimob')
        .select('id, name, number, amount, secretnb')
        .eq('number', trimmedNumber)
        .eq('secretnb', clientSecret.trim())
        .maybeSingle();

      if (clientError || !clientCard) {
        Alert.alert('Error', 'Client card not found or secret incorrect.');
        setProcessing(false);
        return;
      }

      const clientBalance = Number(clientCard.amount ?? 0);
      if (clientBalance < payAmount) {
        Alert.alert('Insufficient funds', 'Your card does not have enough balance.');
        setProcessing(false);
        return;
      }

      const { data: taskerCard, error: taskerCardError } = await supabase
        .from('baridimob')
        .select('id, name, number, amount')
        .eq('number', trimmedTaskerNumber)
        .maybeSingle();

      if (taskerCardError || !taskerCard) {
        Alert.alert('Error', 'Tasker card not found.');
        setProcessing(false);
        return;
      }

      const taskerBalance = Number(taskerCard.amount ?? 0);

      const { error: deductError } = await supabase
        .from('baridimob')
        .update({ amount: clientBalance - payAmount })
        .eq('id', clientCard.id);
      if (deductError) {
        throw deductError;
      }

      const { error: addError } = await supabase
        .from('baridimob')
        .update({ amount: taskerBalance + payAmount })
        .eq('id', taskerCard.id);

      if (addError) {
        console.log('Tasker card update failed, attempting to rollback.');
        await supabase
          .from('baridimob')
          .update({ amount: clientBalance })
          .eq('id', clientCard.id);
        throw addError;
      }

      await supabase
        .from('wallet')
        .update({ amount: taskerBalance + payAmount })
        .eq('tasker_id', taskerId)
        .eq('baridi_id', taskerCard.id);

      Alert.alert('Payment successful', 'Your transfer was completed.', [
        {
          text: 'OK',
          onPress: () => router.replace('/nav/nav1'),
        },
      ]);
    } catch (err: any) {
      console.log('Payment error:', err);
      Alert.alert('Payment failed', err?.message ?? 'Unable to process payment.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Image source={logo2} style={styles.logo} />
      <Text style={styles.title}>Confirm payment</Text>
      <Text style={styles.subtitle}>
        Review the transfer details before confirming. Amount defaults to the tasker quoted price, but
        you can adjust it if needed.
      </Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Tasker card</Text>
        <TextInput
          style={styles.input}
          keyboardType="number-pad"
          maxLength={8}
          placeholder="Tasker 8-digit card number"
          value={taskerCardNumber}
          onChangeText={setTaskerCardNumber}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Your card</Text>
        <TextInput
          style={styles.input}
          keyboardType="number-pad"
          maxLength={8}
          placeholder="Your 8-digit card number"
          value={clientNumber}
          onChangeText={setClientNumber}
        />
        <TextInput
          style={styles.input}
          placeholder="Secret number"
          secureTextEntry
          value={clientSecret}
          onChangeText={setClientSecret}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Amount</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
        value={amountInput}
        onChangeText={setAmountInput}
        />
      </View>

      <TouchableOpacity
        style={styles.payBtn}
        onPress={handlePayment}
        disabled={processing}
      >
        {processing ? <ActivityIndicator color="#fff" /> : <Text style={styles.payText}>Pay now</Text>}
      </TouchableOpacity>

      <TouchableOpacity style={styles.cancelLink} onPress={() => router.back()}>
        <Text style={styles.cancelLinkText}>Cancel and go back</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    backgroundColor: '#E6E6E6',
  },
  logo: {
    width: 66,
    height: 66,
    alignSelf: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#0C3A2D',
  },
  subtitle: {
    textAlign: 'center',
    color: '#4B5563',
    marginTop: 6,
    marginBottom: 20,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 18,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionTitle: { fontWeight: '600', color: '#0C3A2D', marginBottom: 10 },
  detailText: { color: '#111827', marginTop: 4 },
  input: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 10,
    color: '#111827',
  },
  payBtn: {
    backgroundColor: '#0C3A2D',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  payText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  cancelLink: { alignItems: 'center', marginTop: 16 },
  cancelLinkText: { color: '#0C3A2D', fontWeight: '600' },
});
