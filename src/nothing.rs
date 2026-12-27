//! The video decoder people download (FFmpeg from Flathub) is built with five libraries that the system
//! doesn't have and no video needs. It doesn't start without them. This stands in for all five: every
//! name it asks for is here, does nothing and answers 0, which is "there is none".
#![no_std]

#[panic_handler]
fn never(_: &core::panic::PanicInfo) -> ! { loop {} }

macro_rules! nothing {
    ($($name:ident)*) => { $(#[unsafe(no_mangle)] pub extern "C" fn $name() -> usize { 0 })* };
}

nothing! {
    speex_bits_destroy speex_bits_init speex_bits_nbytes speex_bits_pack speex_bits_peek_unsigned
    speex_bits_read_from speex_bits_remaining speex_bits_reset speex_bits_write speex_decode_int
    speex_decode_stereo_int speex_decoder_ctl speex_decoder_destroy speex_decoder_init speex_encode_int
    speex_encode_stereo_int speex_encoder_ctl speex_encoder_destroy speex_encoder_init speex_header_free
    speex_header_to_packet speex_init_header speex_lib_get_mode speex_nb_mode speex_packet_to_header
    speex_std_stereo_request_handler th_comment_clear th_comment_init th_encode_alloc th_encode_ctl
    th_encode_flushheader th_encode_free th_encode_packetout th_encode_ycbcr_in th_info_clear th_info_init
    vdp_device_create_x11 vpx_codec_build_config vpx_codec_control_ vpx_codec_dec_init_ver vpx_codec_decode
    vpx_codec_destroy vpx_codec_enc_config_default vpx_codec_enc_config_set vpx_codec_enc_init_ver
    vpx_codec_encode vpx_codec_err_to_string vpx_codec_error vpx_codec_error_detail vpx_codec_get_caps
    vpx_codec_get_cx_data vpx_codec_get_frame vpx_codec_set_frame_buffer_functions vpx_codec_version
    vpx_codec_version_str vpx_codec_vp8_cx vpx_codec_vp8_dx vpx_codec_vp9_cx vpx_codec_vp9_dx vpx_img_wrap
}
