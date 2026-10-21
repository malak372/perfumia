import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class PerfumiaApi {
  PerfumiaApi._();
  static final instance = PerfumiaApi._();
  static const defaultUrl = 'https://perfumia-production.up.railway.app';
  static const baseUrl = String.fromEnvironment('API_URL', defaultValue: defaultUrl);

  final secure = const FlutterSecureStorage();

  late final Dio dio = Dio(
    BaseOptions(
      baseUrl: baseUrl,
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 20),
    ),
  )
    ..interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await secure.read(key: 'accessToken');
          if (token != null) options.headers['Authorization'] = 'Bearer $token';
          handler.next(options);
        },
        onError: (error, handler) async {
          final original = error.requestOptions;
          if (error.response?.statusCode != 401 ||
              original.extra['retried'] == true ||
              original.path.contains('/auth/refresh')) {
            return handler.next(error);
          }
          final refresh = await secure.read(key: 'refreshToken');
          if (refresh == null) return handler.next(error);
          try {
            final tokens = await Dio(BaseOptions(baseUrl: baseUrl)).post(
              '/auth/refresh',
              data: {'refreshToken': refresh},
            );
            await storeSession(Map<String, dynamic>.from(tokens.data));
            original.headers['Authorization'] = 'Bearer ${tokens.data['accessToken']}';
            original.extra['retried'] = true;
            return handler.resolve(await dio.fetch(original));
          } catch (_) {
            return handler.next(error);
          }
        },
      ),
    );

  Future<void> storeSession(Map<String, dynamic> session) async {
    if (session['accessToken'] != null) {
      await secure.write(key: 'accessToken', value: session['accessToken'].toString());
    }
    if (session['refreshToken'] != null) {
      await secure.write(key: 'refreshToken', value: session['refreshToken'].toString());
    }
  }

  Future<bool> get signedIn async => await secure.read(key: 'accessToken') != null;

  Future<void> logout() async {
    try {
      await dio.post('/auth/logout', data: {'refreshToken': await secure.read(key: 'refreshToken')});
    } catch (_) {}
    await secure.delete(key: 'accessToken');
    await secure.delete(key: 'refreshToken');
  }

  Future<void> login(String email, String password) async {
    final res = await dio.post('/auth/login', data: {'email': email, 'password': password});
    await storeSession(Map<String, dynamic>.from(res.data));
  }

  Future<Map<String, dynamic>> register(String name, String email, String password) async {
    final res = await dio.post('/auth/register', data: {'name': name, 'email': email, 'password': password});
    return Map<String, dynamic>.from(res.data);
  }

  Future<Map<String, dynamic>> verifyEmail(String email, String code) async {
    final res = await dio.post('/auth/verify-email', data: {'email': email, 'code': code});
    final map = Map<String, dynamic>.from(res.data);
    await storeSession(map);
    return map;
  }

  Future<Map<String, dynamic>> resendVerification(String email) async {
    final res = await dio.post('/auth/resend-verification', data: {'email': email});
    return Map<String, dynamic>.from(res.data);
  }

  Future<List<dynamic>> perfumes() async {
    final res = await dio.get('/user/perfumes');
    if (res.data is List) return res.data;
    if (res.data is Map) {
      return (res.data['items'] ?? res.data['perfumes'] ?? []) as List<dynamic>;
    }
    return [];
  }

  Future<Map<String, dynamic>> recommend(Map<String, dynamic> payload) async {
    return Map<String, dynamic>.from((await dio.post('/user/recommendations', data: payload)).data);
  }

  Future<Map<String, dynamic>> profile() async {
    return Map<String, dynamic>.from((await dio.get('/user/profile')).data);
  }

  Future<void> updateSettings(Map<String, dynamic> settings) async {
    await dio.patch('/user/profile/settings', data: settings);
  }
}

String apiError(Object error) {
  if (error is DioException) {
    final msg = error.response?.data;
    if (msg is Map && msg['message'] != null) {
      return msg['message'] is List ? (msg['message'] as List).join(', ') : msg['message'].toString();
    }
    if (error.type == DioExceptionType.connectionError || error.type == DioExceptionType.connectionTimeout) {
      return 'Could not connect to PERFUMIA. Check your internet.';
    }
  }
  return error.toString();
}
