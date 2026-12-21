import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  FolderKanban,
  GraduationCap,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { VeduLogo } from '@/components/brand/VeduLogo';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/store/authStore';

const STUDENT_ITEMS = [
  'Vào lớp nhanh bằng mã mời từ giáo viên',
  'Làm bài có đếm giờ và tự lưu bài làm',
  'Xem điểm số, đáp án và lời giải ngay sau khi nộp',
  'Theo dõi chuyên đề cần ôn và hỏi đáp cùng thầy cô',
] as const;

const TEACHER_ITEMS = [
  'Quản lý lớp học, khóa học và bài giảng tập trung',
  'Số hóa đề thi từ tệp PDF và xây dựng ngân hàng câu hỏi',
  'Tổ chức kỳ thi theo khung giờ và mật khẩu riêng',
  'Chấm trắc nghiệm tự động, chấm tự luận gọn gàng',
] as const;

const DIGITIZE_POINTS = [
  'Tải tệp PDF đề thi có sẵn, tự động tách từng câu hỏi',
  'Lưu ngay vào ngân hàng câu hỏi theo môn và chuyên đề',
  'Giữ rõ công thức Toán, Lý, Hóa và hình minh họa',
  'Lọc nhanh câu hỏi để tạo hoặc trộn đề thi mới',
] as const;

const SAMPLE_OPTIONS = [
  { label: 'A. 0', correct: false },
  { label: 'B. 4', correct: true },
  { label: 'C. 2', correct: false },
  { label: 'D. −2', correct: false },
] as const;

const STEPS = [
  {
    step: 'Bước 1',
    icon: UserPlus,
    title: 'Tạo tài khoản',
    desc: 'Đăng ký nhanh bằng họ tên và email của bạn.',
    iconClass: 'bg-[#EBF2FF] text-[#1D5CE5]',
    pillClass: 'bg-[#EBF2FF] text-[#1D5CE5]',
  },
  {
    step: 'Bước 2',
    icon: BookOpen,
    title: 'Tạo hoặc vào lớp',
    desc: 'Giáo viên tạo lớp mới; học sinh nhập mã mời để tham gia.',
    iconClass: 'bg-[#ECFEFF] text-[#0891B2]',
    pillClass: 'bg-[#ECFEFF] text-[#0891B2]',
  },
  {
    step: 'Bước 3',
    icon: Trophy,
    title: 'Học và luyện đề',
    desc: 'Xem bài giảng, làm bài trực tuyến và theo dõi kết quả.',
    iconClass: 'bg-[#FEF3C7] text-[#D97706]',
    pillClass: 'bg-[#FEF3C7] text-[#B45309]',
  },
] as const;

function Reveal({
  children,
  className = '',
  delayMs = 0,
}: {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.14 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transition-all duration-700 ease-out will-change-transform ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function LandingPage() {
  const isLoggedIn = useAuthStore(
    (s) => s.isAuthenticated || Boolean(s.accessToken),
  );
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (isLoggedIn) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F172A]">
      {/* Sticky Navbar */}
      <header
        className={`sticky top-0 z-40 h-[72px] shrink-0 border-b backdrop-blur-md transition-all duration-200 ${
          scrolled
            ? 'border-[#DCE7FA] bg-white/95 shadow-[0_6px_24px_rgba(15,23,42,0.06)]'
            : 'border-[#E2E8F0] bg-white/85'
        }`}
      >
        <div className="mx-auto flex h-full max-w-[1140px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link to="/" className="inline-flex items-center no-underline">
            <VeduLogo variant="horizontal" size="sm" showTagline />
          </Link>

          <nav className="hidden md:flex items-center gap-1 text-[14px] font-medium text-[#475569]">
            <a
              href="#hoc-sinh"
              className="rounded-lg px-3 py-1.5 hover:bg-[#EBF2FF]/80 hover:text-[#1D5CE5] transition-colors"
            >
              Học sinh
            </a>
            <a
              href="#giao-vien"
              className="rounded-lg px-3 py-1.5 hover:bg-[#EBF2FF]/80 hover:text-[#1D5CE5] transition-colors"
            >
              Giáo viên
            </a>
            <a
              href="#so-hoa"
              className="rounded-lg px-3 py-1.5 hover:bg-[#EBF2FF]/80 hover:text-[#1D5CE5] transition-colors"
            >
              Số hóa đề thi
            </a>
            <a
              href="#cach-bat-dau"
              className="rounded-lg px-3 py-1.5 hover:bg-[#EBF2FF]/80 hover:text-[#1D5CE5] transition-colors"
            >
              Cách bắt đầu
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <Link to="/login">
              <Button
                variant="ghost"
                size="md"
                className="rounded-[8px] px-3.5 text-[#334155] hover:text-[#0F172A]"
              >
                Đăng nhập
              </Button>
            </Link>
            <Link to="/register">
              <Button
                variant="primary"
                size="md"
                className="rounded-[8px] px-4 shadow-[0_4px_12px_rgba(29,92,229,0.2)] transition-transform duration-150 hover:-translate-y-0.5"
              >
                Đăng ký
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-[#DCE7FA] bg-gradient-to-b from-[#EEF5FF] via-[#F7FAFF] to-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border-[26px] border-[#06B6D4]/12"
          />

          <div className="relative mx-auto max-w-[1140px] px-5 sm:px-8 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="md:col-span-6 space-y-6 animate-vedu-fade-up">
                <h1 className="text-[32px] sm:text-[40px] lg:text-[44px] font-bold leading-[1.16] tracking-[-0.025em] text-[#0F172A]">
                  Lớp học, thi và{' '}
                  <span className="text-[#1D5CE5]">luyện đề</span> trực tuyến.
                </h1>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link to="/register">
                    <Button
                      variant="primary"
                      size="lg"
                      className="h-11 rounded-[8px] px-6 text-[14px] font-semibold shadow-[0_6px_16px_rgba(29,92,229,0.22)] transition-transform duration-150 hover:-translate-y-0.5"
                      icon={<ArrowRight className="h-4 w-4" strokeWidth={2} />}
                    >
                      Bắt đầu miễn phí
                    </Button>
                  </Link>
                  <Link to="/login">
                    <Button
                      variant="secondary"
                      size="lg"
                      className="h-11 rounded-[8px] border-[#CBD5E1] bg-white px-6 text-[14px] font-medium text-[#0F172A] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#F8FAFC]"
                    >
                      Đăng nhập
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Bespoke Hero Illustration */}
              <div
                className="md:col-span-6 flex justify-center md:justify-end animate-vedu-fade-up"
                style={{ animationDelay: '120ms' }}
              >
                <div className="animate-vedu-float w-full max-w-[480px] overflow-hidden rounded-2xl border border-[#DCE7FA] bg-white shadow-[0_18px_42px_rgba(29,92,229,0.10)]">
                  <img
                    src="/images/hero-learning.jpg"
                    alt="Không gian học tập, thi và luyện đề trực tuyến vEdu"
                    className="block w-full h-auto object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Role Section */}
        <section className="mx-auto max-w-[1140px] px-5 sm:px-8 py-14 sm:py-16">
          <Reveal>
            <h2 className="text-center text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] text-[#0F172A]">
              Dành cho học sinh và giáo viên
            </h2>
          </Reveal>

          <div className="mt-9 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
            <Reveal delayMs={60}>
              <div
                id="hoc-sinh"
                className="h-full scroll-mt-24 rounded-[12px] border border-[#E2E8F0] border-t-[3px] border-t-[#1D5CE5] bg-white p-6 sm:p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_14px_32px_rgba(29,92,229,0.08)]"
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#EBF2FF] text-[#1D5CE5]">
                    <GraduationCap className="h-5 w-5" strokeWidth={1.9} />
                  </span>
                  <h3 className="text-[18px] font-bold text-[#0F172A]">
                    Học sinh
                  </h3>
                </div>
                <ul className="mt-5 space-y-3 text-[14px] text-[#334155]">
                  {STUDENT_ITEMS.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#1D5CE5]"
                        strokeWidth={2}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>

            <Reveal delayMs={140}>
              <div
                id="giao-vien"
                className="h-full scroll-mt-24 rounded-[12px] border border-[#E2E8F0] border-t-[3px] border-t-[#06B6D4] bg-white p-6 sm:p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_14px_32px_rgba(6,182,212,0.10)]"
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#ECFEFF] text-[#0891B2]">
                    <BookOpen className="h-5 w-5" strokeWidth={1.9} />
                  </span>
                  <h3 className="text-[18px] font-bold text-[#0F172A]">
                    Giáo viên
                  </h3>
                </div>
                <ul className="mt-5 space-y-3 text-[14px] text-[#334155]">
                  {TEACHER_ITEMS.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#0891B2]"
                        strokeWidth={2}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </div>

          {/* Core Feature: PDF Digitization & Question Bank */}
          <Reveal delayMs={100}>
            <div
              id="so-hoa"
              className="mt-10 scroll-mt-24 rounded-2xl border border-[#DCE7FA] bg-gradient-to-br from-[#F4F8FF] via-white to-[#F0FBFE] p-6 sm:p-8 lg:p-10 transition-shadow duration-300 hover:shadow-[0_16px_40px_rgba(29,92,229,0.08)]"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 items-center">
                {/* Left: Clean Introduction */}
                <div className="md:col-span-6 space-y-5">
                  <h3 className="text-[24px] sm:text-[30px] font-bold leading-[1.2] tracking-[-0.02em] text-[#0F172A]">
                    Số hóa đề thi &amp; tạo ngân hàng câu hỏi
                  </h3>

                  <ul className="space-y-3 text-[15px] text-[#334155]">
                    {DIGITIZE_POINTS.map((point) => (
                      <li key={point} className="flex items-start gap-3">
                        <CheckCircle2
                          className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#1D5CE5]"
                          strokeWidth={2}
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Right: PDF -> Question Bank Visual */}
                <div className="md:col-span-6">
                  <div className="mx-auto w-full max-w-[440px] space-y-3">
                    {/* Source PDF card */}
                    <div className="flex items-center gap-3.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3.5 shadow-[0_4px_14px_rgba(15,23,42,0.04)] transition-transform duration-300 hover:-translate-y-0.5">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#DC2626] font-bold text-[11px] tracking-wide border border-[#FECACA]">
                        PDF
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold text-[#0F172A]">
                          De_Thi_Thu_Toan_12.pdf
                        </p>
                        <p className="text-[12px] text-[#64748B]">
                          40 câu · Tệp gốc
                        </p>
                      </div>
                    </div>

                    {/* Animated connector pill */}
                    <div className="flex justify-center">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF2FF] border border-[#B4CEFC] px-3.5 py-1 text-[12px] font-semibold text-[#1D5CE5]">
                        <ArrowDown
                          className="h-3.5 w-3.5 animate-vedu-nudge"
                          strokeWidth={2.2}
                        />
                        Số hóa &amp; lưu ngân hàng câu hỏi
                      </span>
                    </div>

                    {/* Converted Question + Bank tags */}
                    <div className="rounded-xl border border-[#B4CEFC] bg-white p-4 shadow-[0_10px_28px_rgba(29,92,229,0.08)] transition-transform duration-300 hover:-translate-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-[6px] bg-[#EBF2FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D5CE5]">
                          Câu 1 · Trắc nghiệm
                        </span>
                        <span className="text-[11px] font-medium text-[#137333]">
                          Sẵn sàng giao bài
                        </span>
                      </div>
                      <p className="mt-2.5 text-[14px] leading-relaxed text-[#0F172A]">
                        Cho hàm số{' '}
                        <span className="font-medium">y = x³ − 3x + 2</span>. Giá
                        trị cực đại của hàm số là:
                      </p>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        {SAMPLE_OPTIONS.map((opt) => (
                          <div
                            key={opt.label}
                            className={`flex items-center justify-between rounded-[8px] border px-3 py-1.5 text-[13px] font-medium ${
                              opt.correct
                                ? 'border-[#1D5CE5] bg-[#EBF2FF] text-[#1D5CE5]'
                                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {opt.correct && (
                              <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
                            )}
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#F1F5F9] pt-2.5 text-[11px] font-medium">
                        <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#ECFEFF] px-2 py-0.5 text-[#0891B2]">
                          <FolderKanban className="h-3 w-3" strokeWidth={2} />
                          Ngân hàng câu hỏi
                        </span>
                        <span className="rounded-[5px] bg-[#F1F5F9] px-2 py-0.5 text-[#475569]">
                          Toán 12
                        </span>
                        <span className="rounded-[5px] bg-[#FEF3C7] px-2 py-0.5 text-[#B45309]">
                          Hàm số
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Cohesive 3-Step Card */}
        <section
          id="cach-bat-dau"
          className="scroll-mt-20 border-y border-[#E2E8F0] bg-[#F8FAFC]"
        >
          <div className="mx-auto max-w-[1140px] px-5 sm:px-8 py-14 sm:py-16">
            <Reveal>
              <h2 className="text-center text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] text-[#0F172A]">
                Bắt đầu trong 3 bước
              </h2>
            </Reveal>

            <Reveal delayMs={80}>
              <div className="mt-9 overflow-hidden rounded-2xl border border-[#DCE7FA] bg-white shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
                <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]">
                  {STEPS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.step}
                        className="p-7 flex flex-col transition-colors duration-200 hover:bg-[#F8FBFF]"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span
                            className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${item.iconClass}`}
                          >
                            <Icon className="h-5 w-5" strokeWidth={1.9} />
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${item.pillClass}`}
                          >
                            {item.step}
                          </span>
                        </div>
                        <h3 className="mt-5 text-[17px] font-bold text-[#0F172A]">
                          {item.title}
                        </h3>
                        <p className="mt-1.5 text-[14px] leading-relaxed text-[#64748B]">
                          {item.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Bright Airy CTA Card */}
        <section className="mx-auto max-w-[1140px] px-5 sm:px-8 py-14 sm:py-16">
          <Reveal>
            <div className="relative overflow-hidden rounded-2xl border border-[#C7DCFA] bg-gradient-to-br from-[#E7F0FF] via-[#F0F7FF] to-[#E3F8FC] px-6 py-10 sm:px-12 sm:py-12 text-center shadow-[0_12px_32px_rgba(29,92,229,0.08)]">
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 h-64 w-64 opacity-60"
                viewBox="0 0 260 260"
                fill="none"
              >
                <circle cx="170" cy="90" r="110" stroke="#FFFFFF" strokeWidth="2" />
                <circle cx="170" cy="90" r="72" stroke="#FFFFFF" strokeWidth="1.5" />
              </svg>
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute -left-14 -bottom-16 h-56 w-56 opacity-55"
                viewBox="0 0 240 240"
                fill="none"
              >
                <circle cx="100" cy="140" r="95" stroke="#FFFFFF" strokeWidth="2" />
              </svg>

              <div className="relative mx-auto flex max-w-[560px] flex-col items-center gap-4">
                <VeduLogo variant="app-icon" size="md" />
                <div>
                  <h2 className="text-[22px] sm:text-[28px] font-bold tracking-[-0.02em] text-[#0F172A]">
                    Bắt đầu cùng vEdu ngay hôm nay
                  </h2>
                  <p className="mt-1.5 text-[15px] text-[#475569]">
                    Tạo lớp học và luyện đề miễn phí cho học sinh, giáo viên.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <Link to="/register">
                    <Button
                      variant="primary"
                      size="md"
                      className="h-11 rounded-[8px] bg-[#1D5CE5] px-7 text-[14px] font-semibold text-white shadow-[0_6px_16px_rgba(29,92,229,0.22)] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#1648B8]"
                    >
                      Tạo tài khoản
                    </Button>
                  </Link>
                  <Link to="/login">
                    <Button
                      variant="secondary"
                      size="md"
                      className="h-11 rounded-[8px] border-[#B4CEFC] bg-white px-7 text-[14px] font-semibold text-[#1D5CE5] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#F5F9FF]"
                    >
                      Đăng nhập
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <Footer />
    </div>
  );
}
