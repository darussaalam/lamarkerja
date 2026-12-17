import re
from datetime import datetime

MONTHS_ID = [
    "", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
]

PRESET_TEMPLATES = {
    "id": {
        "formal": {
            "label": "Formal & Rapi (Korporat / Umum)",
            "subject": "Lamaran Pekerjaan - {{posisi}} - {{nama_pelamar}}",
            "email_body": (
                "Yth. Tim HRD {{nama_pt}},\n\n"
                "Saya {{nama_pelamar}} bermaksud mengajukan lamaran untuk posisi {{posisi}} di {{nama_pt}} "
                "sesuai informasi lowongan yang saya peroleh melalui {{sumber_info}}.\n\n"
                "Saya memiliki latar belakang {{pendidikan}} dengan pengalaman dan keahlian utama di bidang {{keahlian_utama}}. "
                "Saya terbiasa bekerja rapi, bertanggung jawab terhadap target, serta siap beradaptasi dengan alur kerja tim di {{nama_pt}}.\n\n"
                "Sebagai bahan pertimbangan, saya lampirkan berkas lamaran lengkap beserta CV dan dokumen pendukung. "
                "Saya siap mengikuti tahap wawancara untuk membahas kontribusi yang dapat saya berikan.\n\n"
                "Terima kasih atas waktu dan perhatian Bapak/Ibu.\n\n"
                "Hormat saya,\n"
                "{{nama_pelamar}}\n"
                "{{telepon_pelamar}} | {{email_pelamar}}"
            ),
            "letter_body": (
                "{{domisili}}, {{tanggal}}\n\n"
                "Kepada Yth.\n"
                "HRD {{nama_pt}}\n"
                "Di Tempat\n\n"
                "Dengan hormat,\n\n"
                "Melalui surat ini, saya yang bertanda tangan di bawah ini:\n"
                "Nama : {{nama_pelamar}}\n"
                "Pendidikan : {{pendidikan}}\n"
                "Domisili : {{domisili}}\n"
                "No. Telepon / WA : {{telepon_pelamar}}\n"
                "Email : {{email_pelamar}}\n\n"
                "Bermaksud mengajukan lamaran pekerjaan untuk posisi {{posisi}} di {{nama_pt}} berdasarkan informasi dari {{sumber_info}}. "
                "Dengan bekal keahlian di bidang {{keahlian_utama}}, saya yakin dapat memberikan kontribusi nyata dan menjaga kualitas kerja di perusahaan.\n\n"
                "Sebagai bahan pertimbangan, bersama surat ini saya sertakan CV dan dokumen pendukung lainnya. "
                "Saya siap menghadiri sesi wawancara sesuai jadwal yang ditentukan oleh pihak {{nama_pt}}.\n\n"
                "Demikian surat lamaran ini saya sampaikan. Atas perhatian dan kesempatan yang diberikan, saya ucapkan terima kasih.\n\n"
                "Hormat saya,\n\n\n"
                "{{nama_pelamar}}"
            ),
        },
        "ringkas": {
            "label": "Ringkas & Langsung (Startup / Operasional)",
            "subject": "Lamaran {{posisi}} - {{nama_pelamar}}",
            "email_body": (
                "Halo Tim Rekrutmen {{nama_pt}},\n\n"
                "Saya {{nama_pelamar}}, melamar untuk posisi {{posisi}} di {{nama_pt}} yang saya lihat melalui {{sumber_info}}.\n\n"
                "Ringkasan profil saya:\n"
                "- Latar belakang: {{pendidikan}}\n"
                "- Keahlian utama: {{keahlian_utama}}\n"
                "- Domisili: {{domisili}}\n\n"
                "CV dan berkas pendukung sudah saya lampirkan pada email ini. Jika profil saya sesuai dengan kebutuhan tim, "
                "saya siap berdiskusi lebih lanjut melalui wawancara kapan saja.\n\n"
                "Terima kasih,\n"
                "{{nama_pelamar}}\n"
                "{{telepon_pelamar}} | {{email_pelamar}}"
            ),
            "letter_body": (
                "{{domisili}}, {{tanggal}}\n\n"
                "Yth. Tim Rekrutmen {{nama_pt}}\n\n"
                "Saya {{nama_pelamar}} mengajukan lamaran untuk posisi {{posisi}} di {{nama_pt}} (sumber informasi: {{sumber_info}}).\n\n"
                "Dengan latar belakang {{pendidikan}} dan keahlian {{keahlian_utama}}, saya terbiasa menuntaskan pekerjaan secara cepat, "
                "akurat, dan kolaboratif. Seluruh dokumen pendukung telah saya sertakan pada lampiran.\n\n"
                "Saya siap mengikuti wawancara untuk menjelaskan pengalaman saya lebih detail.\n\n"
                "Hormat saya,\n\n"
                "{{nama_pelamar}}\n"
                "{{telepon_pelamar}} | {{email_pelamar}}"
            ),
        },
        "fresh_grad": {
            "label": "Fresh Graduate / Siap Berkembang",
            "subject": "Lamaran Pekerjaan {{posisi}} - {{nama_pelamar}}",
            "email_body": (
                "Yth. Tim HRD {{nama_pt}},\n\n"
                "Perkenalkan saya {{nama_pelamar}}, lulusan {{pendidikan}}. Melalui {{sumber_info}}, saya mengetahui {{nama_pt}} "
                "sedang membuka kesempatan untuk posisi {{posisi}} dan saya tertarik untuk bergabung.\n\n"
                "Selama masa studi dan kegiatan praktik, saya mengasah kemampuan di bidang {{keahlian_utama}}. "
                "Saya cepat beradaptasi dengan sistem kerja baru, teliti, dan siap belajar langsung dari tim di {{nama_pt}}.\n\n"
                "Saya lampirkan CV, ijazah, transkrip nilai, dan dokumen pendukung lainnya. Saya siap mengikuti wawancara "
                "sesuai jadwal yang Bapak/Ibu tentukan.\n\n"
                "Hormat saya,\n"
                "{{nama_pelamar}}\n"
                "{{telepon_pelamar}} | {{email_pelamar}}"
            ),
            "letter_body": (
                "{{domisili}}, {{tanggal}}\n\n"
                "Kepada Yth.\n"
                "HRD {{nama_pt}}\n\n"
                "Dengan hormat,\n\n"
                "Saya {{nama_pelamar}} ({{pendidikan}}) mengajukan lamaran untuk posisi {{posisi}} di {{nama_pt}} "
                "berdasarkan informasi dari {{sumber_info}}.\n\n"
                "Meski baru memulai karier profesional, saya memiliki fondasi yang kuat dalam {{keahlian_utama}} serta terbiasa "
                "bekerja terstruktur dan tepat waktu. Saya melampirkan CV dan dokumen akademik sebagai bahan pertimbangan.\n\n"
                "Terima kasih atas perhatian Bapak/Ibu. Saya siap mengikuti proses seleksi selanjutnya.\n\n"
                "Hormat saya,\n\n\n"
                "{{nama_pelamar}}\n"
                "{{telepon_pelamar}} | {{email_pelamar}}"
            ),
        },
    },
    "en": {
        "formal": {
            "label": "Professional Standard (English)",
            "subject": "Application for {{posisi}} - {{nama_pelamar}}",
            "email_body": (
                "Dear Hiring Team at {{nama_pt}},\n\n"
                "I am writing to apply for the {{posisi}} position at {{nama_pt}}, as listed on {{sumber_info}}.\n\n"
                "With a background in {{pendidikan}} and hands-on strengths in {{keahlian_utama}}, "
                "I am confident I can contribute immediately to your team's daily operations and goals.\n\n"
                "I have attached my resume and supporting documents for your review. "
                "I welcome the opportunity to discuss how my skills fit {{nama_pt}} in an interview.\n\n"
                "Sincerely,\n"
                "{{nama_pelamar}}\n"
                "{{telepon_pelamar}} | {{email_pelamar}}"
            ),
            "letter_body": (
                "{{domisili}}, {{tanggal}}\n\n"
                "To the Hiring Manager,\n"
                "{{nama_pt}}\n\n"
                "Dear Hiring Manager,\n\n"
                "Please accept my application for the {{posisi}} role at {{nama_pt}}, found via {{sumber_info}}.\n\n"
                "My background in {{pendidikan}} and practical experience in {{keahlian_utama}} equip me to deliver "
                "consistent results and collaborate effectively with your team.\n\n"
                "My CV and supporting records are attached. Thank you for your time and consideration.\n\n"
                "Sincerely,\n\n\n"
                "{{nama_pelamar}}\n"
                "{{telepon_pelamar}} | {{email_pelamar}}"
            ),
        },
    },
}

HRD_RECOMMENDATIONS = [
    {
        "title": "1. Satu PDF Gabungan vs Banyak Lampiran Terpisah",
        "detail": "HRD paling cepat meninjau 1 file PDF gabungan dengan urutan: Surat Lamaran -> CV -> Portofolio/Sertifikat relevan -> Ijazah & Transkrip. Jika perusahaan mewajibkan file terpisah, bungkus dalam 1 arsip ZIP bernomor urut (01_Surat, 02_CV, dst).",
    },
    {
        "title": "2. Subjek Email yang Langsung Terbaca",
        "detail": "Gunakan format 'Lamaran Pekerjaan - [Posisi] - [Nama Lengkap]'. Hindari subjek kosong atau hanya 'Lamaran Kerja' karena sering terlewat saat HRD menyaring inbox.",
    },
    {
        "title": "3. Ukuran Berkas Ideal di Gmail",
        "detail": "Meskipun batas Gmail adalah 25 MB, usahakan total lampiran di bawah 2 MB sampai 5 MB agar cepat dibuka di laptop maupun ponsel rekruter tanpa buram.",
    },
    {
        "title": "4. Penamaan File Profesional",
        "detail": "Hindari nama file seperti 'CV_baru_revisi2.pdf'. Gunakan pola 'Berkas_NamaLengkap_Posisi_NamaPT.pdf' agar mudah dicari kembali oleh HRD.",
    },
]


def format_indonesian_date(dt: datetime | None = None) -> str:
    now = dt or datetime.now()
    return f"{now.day} {MONTHS_ID[now.month]} {now.year}"


def sanitize_filename_part(value: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9]+", "_", (value or "").strip())
    return cleaned.strip("_") or "Umum"


def render_variables(template: str, variables: dict[str, str]) -> str:
    result = template or ""
    for key, val in variables.items():
        if val:
            result = result.replace(f"{{{{{key}}}}}", val)
    return result
