export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      account_deletion_requests: {
        Row: {
          admin_notes: string | null
          created_at: string | null
          email: string
          id: string
          processed_at: string | null
          processed_by: string | null
          reason: string
          requested_at: string | null
          status: Database["public"]["Enums"]["deletion_request_status"]
          updated_at: string | null
          user_id: string
        }
        Insert: {
          admin_notes?: string | null
          created_at?: string | null
          email: string
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          reason: string
          requested_at?: string | null
          status?: Database["public"]["Enums"]["deletion_request_status"]
          updated_at?: string | null
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string | null
          email?: string
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          reason?: string
          requested_at?: string | null
          status?: Database["public"]["Enums"]["deletion_request_status"]
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          checklist: Json
          created_at: string
          description: string | null
          fields: Json
          id: string
          image_url: string | null
          is_active: boolean
          min_photos: number
          name: string
          photo_guidance: string | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          checklist?: Json
          created_at?: string
          description?: string | null
          fields?: Json
          id?: string
          image_url?: string | null
          is_active?: boolean
          min_photos?: number
          name: string
          photo_guidance?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          checklist?: Json
          created_at?: string
          description?: string | null
          fields?: Json
          id?: string
          image_url?: string | null
          is_active?: boolean
          min_photos?: number
          name?: string
          photo_guidance?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      coin_purchases: {
        Row: {
          base_npr: number
          buyer_id: string
          coins: number
          created_at: string
          gateway_fee_npr: number
          processed_at: string | null
          reference_code: string | null
          status: string
          total_npr: number
          transaction_uuid: string
        }
        Insert: {
          base_npr: number
          buyer_id: string
          coins: number
          created_at?: string
          gateway_fee_npr: number
          processed_at?: string | null
          reference_code?: string | null
          status?: string
          total_npr: number
          transaction_uuid: string
        }
        Update: {
          base_npr?: number
          buyer_id?: string
          coins?: number
          created_at?: string
          gateway_fee_npr?: number
          processed_at?: string | null
          reference_code?: string | null
          status?: string
          total_npr?: number
          transaction_uuid?: string
        }
        Relationships: [
          {
            foreignKeyName: "coin_purchases_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      founder_circle_applications: {
        Row: {
          admin_notes: string | null
          approved_at: string | null
          created_at: string
          email: string
          founder_access_code: string | null
          full_name: string
          history: Json
          id: string
          instagram_link: string | null
          is_approved: boolean
          is_creator: boolean
          is_seller: boolean
          other_link: string | null
          rejected_at: string | null
          tiktok_link: string | null
          updated_at: string
        }
        Insert: {
          admin_notes?: string | null
          approved_at?: string | null
          created_at?: string
          email: string
          founder_access_code?: string | null
          full_name: string
          history?: Json
          id?: string
          instagram_link?: string | null
          is_approved?: boolean
          is_creator?: boolean
          is_seller?: boolean
          other_link?: string | null
          rejected_at?: string | null
          tiktok_link?: string | null
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          approved_at?: string | null
          created_at?: string
          email?: string
          founder_access_code?: string | null
          full_name?: string
          history?: Json
          id?: string
          instagram_link?: string | null
          is_approved?: boolean
          is_creator?: boolean
          is_seller?: boolean
          other_link?: string | null
          rejected_at?: string | null
          tiktok_link?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      issue_reports: {
        Row: {
          admin_notes: string | null
          category: string
          created_at: string
          description: string
          id: string
          screenshot_urls: string[]
          status: string
          updated_at: string
          user_email: string
          user_id: string
        }
        Insert: {
          admin_notes?: string | null
          category: string
          created_at?: string
          description: string
          id?: string
          screenshot_urls?: string[]
          status?: string
          updated_at?: string
          user_email: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          screenshot_urls?: string[]
          status?: string
          updated_at?: string
          user_email?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string | null
          data: Json | null
          id: string
          is_deleted: boolean | null
          is_read: boolean | null
          read: boolean | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string | null
          data?: Json | null
          id?: string
          is_deleted?: boolean | null
          is_read?: boolean | null
          read?: boolean | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string | null
          data?: Json | null
          id?: string
          is_deleted?: boolean | null
          is_read?: boolean | null
          read?: boolean | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      offer_code_usages: {
        Row: {
          client_email: string | null
          client_user_id: string | null
          discount_amount: number
          discount_percent: number
          discounted_items_total: number
          final_amount: number
          id: string
          items_subtotal: number
          metadata: Json | null
          offer_code_id: string
          order_id: string | null
          owner_user_id: string
          used_at: string
        }
        Insert: {
          client_email?: string | null
          client_user_id?: string | null
          discount_amount: number
          discount_percent: number
          discounted_items_total: number
          final_amount: number
          id?: string
          items_subtotal: number
          metadata?: Json | null
          offer_code_id: string
          order_id?: string | null
          owner_user_id: string
          used_at?: string
        }
        Update: {
          client_email?: string | null
          client_user_id?: string | null
          discount_amount?: number
          discount_percent?: number
          discounted_items_total?: number
          final_amount?: number
          id?: string
          items_subtotal?: number
          metadata?: Json | null
          offer_code_id?: string
          order_id?: string | null
          owner_user_id?: string
          used_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "offer_code_usages_offer_code_id_fkey"
            columns: ["offer_code_id"]
            isOneToOne: false
            referencedRelation: "offer_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_code_usages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      offer_codes: {
        Row: {
          code: string
          code_normalized: string
          created_at: string
          deleted_at: string | null
          discount_percent: number
          expires_at: string
          id: string
          owner_user_id: string
          updated_at: string
        }
        Insert: {
          code: string
          code_normalized: string
          created_at?: string
          deleted_at?: string | null
          discount_percent: number
          expires_at: string
          id?: string
          owner_user_id: string
          updated_at?: string
        }
        Update: {
          code?: string
          code_normalized?: string
          created_at?: string
          deleted_at?: string | null
          discount_percent?: number
          expires_at?: string
          id?: string
          owner_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          cover_image: string | null
          created_at: string | null
          id: string
          order_id: string
          price: number
          product_id: string
          product_name: string
          quantity: number
        }
        Insert: {
          cover_image?: string | null
          created_at?: string | null
          id?: string
          order_id: string
          price: number
          product_id: string
          product_name: string
          quantity: number
        }
        Update: {
          cover_image?: string | null
          created_at?: string | null
          id?: string
          order_id?: string
          price?: number
          product_id?: string
          product_name?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          amount: number
          buyer_email: string
          buyer_name: string
          buyer_notes: string | null
          buyer_user_id: string | null
          created_at: string
          discounted_items_total: number | null
          history: Json
          id: string
          items_subtotal: number | null
          metadata: Json | null
          ncm_data: Json | null
          ncm_delivery_charge: number | null
          ncm_delivery_status: string | null
          ncm_last_synced_at: string | null
          ncm_order_id: number | null
          ncm_payment_status: string | null
          ncm_status: string | null
          offer_code_id: string | null
          offer_code_text: string | null
          offer_discount_amount: number | null
          offer_discount_percent: number | null
          order_code: string | null
          paid_with_thriftcoin: boolean
          payment_method: string
          platform_earnings: number
          price_offer_id: string | null
          product_id: string | null
          quantity: number
          seller_id: string
          sellers_earning: number
          shipping_address: Json
          shipping_bill_image: string | null
          shipping_fee: number | null
          shipping_id: string | null
          shipping_option: string | null
          status: Database["public"]["Enums"]["order_status"]
          thriftcoin_awarded: number
          thriftcoin_awarded_at: string | null
          thriftcoin_buyer_id: string | null
          thriftcoin_refunded_at: string | null
          thriftcoin_settled_at: string | null
          thriftcoin_settled_by: string | null
          thriftcoin_spent: number
          transaction_code: string | null
          transaction_uuid: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          buyer_email: string
          buyer_name: string
          buyer_notes?: string | null
          buyer_user_id?: string | null
          created_at?: string
          discounted_items_total?: number | null
          history?: Json
          id?: string
          items_subtotal?: number | null
          metadata?: Json | null
          ncm_data?: Json | null
          ncm_delivery_charge?: number | null
          ncm_delivery_status?: string | null
          ncm_last_synced_at?: string | null
          ncm_order_id?: number | null
          ncm_payment_status?: string | null
          ncm_status?: string | null
          offer_code_id?: string | null
          offer_code_text?: string | null
          offer_discount_amount?: number | null
          offer_discount_percent?: number | null
          order_code?: string | null
          paid_with_thriftcoin?: boolean
          payment_method?: string
          platform_earnings?: number
          price_offer_id?: string | null
          product_id?: string | null
          quantity?: number
          seller_id: string
          sellers_earning?: number
          shipping_address: Json
          shipping_bill_image?: string | null
          shipping_fee?: number | null
          shipping_id?: string | null
          shipping_option?: string | null
          status: Database["public"]["Enums"]["order_status"]
          thriftcoin_awarded?: number
          thriftcoin_awarded_at?: string | null
          thriftcoin_buyer_id?: string | null
          thriftcoin_refunded_at?: string | null
          thriftcoin_settled_at?: string | null
          thriftcoin_settled_by?: string | null
          thriftcoin_spent?: number
          transaction_code?: string | null
          transaction_uuid?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          buyer_email?: string
          buyer_name?: string
          buyer_notes?: string | null
          buyer_user_id?: string | null
          created_at?: string
          discounted_items_total?: number | null
          history?: Json
          id?: string
          items_subtotal?: number | null
          metadata?: Json | null
          ncm_data?: Json | null
          ncm_delivery_charge?: number | null
          ncm_delivery_status?: string | null
          ncm_last_synced_at?: string | null
          ncm_order_id?: number | null
          ncm_payment_status?: string | null
          ncm_status?: string | null
          offer_code_id?: string | null
          offer_code_text?: string | null
          offer_discount_amount?: number | null
          offer_discount_percent?: number | null
          order_code?: string | null
          paid_with_thriftcoin?: boolean
          payment_method?: string
          platform_earnings?: number
          price_offer_id?: string | null
          product_id?: string | null
          quantity?: number
          seller_id?: string
          sellers_earning?: number
          shipping_address?: Json
          shipping_bill_image?: string | null
          shipping_fee?: number | null
          shipping_id?: string | null
          shipping_option?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          thriftcoin_awarded?: number
          thriftcoin_awarded_at?: string | null
          thriftcoin_buyer_id?: string | null
          thriftcoin_refunded_at?: string | null
          thriftcoin_settled_at?: string | null
          thriftcoin_settled_by?: string | null
          thriftcoin_spent?: number
          transaction_code?: string | null
          transaction_uuid?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_offer_code_id_fkey"
            columns: ["offer_code_id"]
            isOneToOne: false
            referencedRelation: "offer_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_price_offer_id_fkey"
            columns: ["price_offer_id"]
            isOneToOne: false
            referencedRelation: "price_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_thriftcoin_buyer_id_fkey"
            columns: ["thriftcoin_buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_metadata: {
        Row: {
          amount: number
          buyer_email: string
          buyer_name: string
          buyer_notes: string | null
          cart_items: Json | null
          created_at: string
          discounted_items_total: number | null
          expires_at: string
          id: string
          is_processed: boolean
          items_subtotal: number | null
          offer_code_id: string | null
          offer_code_text: string | null
          offer_discount_amount: number | null
          offer_discount_percent: number | null
          payment_method: string | null
          price_offer_id: string | null
          product_id: string | null
          quantity: number
          seller_id: string
          shipping_address: Json
          shipping_option: string | null
          transaction_uuid: string
        }
        Insert: {
          amount: number
          buyer_email: string
          buyer_name: string
          buyer_notes?: string | null
          cart_items?: Json | null
          created_at?: string
          discounted_items_total?: number | null
          expires_at?: string
          id?: string
          is_processed?: boolean
          items_subtotal?: number | null
          offer_code_id?: string | null
          offer_code_text?: string | null
          offer_discount_amount?: number | null
          offer_discount_percent?: number | null
          payment_method?: string | null
          price_offer_id?: string | null
          product_id?: string | null
          quantity?: number
          seller_id: string
          shipping_address: Json
          shipping_option?: string | null
          transaction_uuid: string
        }
        Update: {
          amount?: number
          buyer_email?: string
          buyer_name?: string
          buyer_notes?: string | null
          cart_items?: Json | null
          created_at?: string
          discounted_items_total?: number | null
          expires_at?: string
          id?: string
          is_processed?: boolean
          items_subtotal?: number | null
          offer_code_id?: string | null
          offer_code_text?: string | null
          offer_discount_amount?: number | null
          offer_discount_percent?: number | null
          payment_method?: string | null
          price_offer_id?: string | null
          product_id?: string | null
          quantity?: number
          seller_id?: string
          shipping_address?: Json
          shipping_option?: string | null
          transaction_uuid?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_metadata_offer_code_id_fkey"
            columns: ["offer_code_id"]
            isOneToOne: false
            referencedRelation: "offer_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_metadata_price_offer_id_fkey"
            columns: ["price_offer_id"]
            isOneToOne: false
            referencedRelation: "price_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_metadata_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_metadata_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_requests: {
        Row: {
          account_details: Json | null
          admin_notes: string | null
          amount: number
          attachments: string[] | null
          created_at: string
          history: Json
          id: string
          notes: string | null
          payment_method: string | null
          processed_at: string | null
          processed_by: string | null
          released_at: string | null
          status: Database["public"]["Enums"]["payment_request_status"]
          transaction_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          account_details?: Json | null
          admin_notes?: string | null
          amount: number
          attachments?: string[] | null
          created_at?: string
          history?: Json
          id?: string
          notes?: string | null
          payment_method?: string | null
          processed_at?: string | null
          processed_by?: string | null
          released_at?: string | null
          status?: Database["public"]["Enums"]["payment_request_status"]
          transaction_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_details?: Json | null
          admin_notes?: string | null
          amount?: number
          attachments?: string[] | null
          created_at?: string
          history?: Json
          id?: string
          notes?: string | null
          payment_method?: string | null
          processed_at?: string | null
          processed_by?: string | null
          released_at?: string | null
          status?: Database["public"]["Enums"]["payment_request_status"]
          transaction_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_requests_processed_by_fkey"
            columns: ["processed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      price_offer_events: {
        Row: {
          actor: string
          amount: number | null
          created_at: string
          id: string
          kind: string
          note: string | null
          offer_id: string
        }
        Insert: {
          actor: string
          amount?: number | null
          created_at?: string
          id?: string
          kind: string
          note?: string | null
          offer_id: string
        }
        Update: {
          actor?: string
          amount?: number | null
          created_at?: string
          id?: string
          kind?: string
          note?: string | null
          offer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_offer_events_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "price_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      price_offers: {
        Row: {
          accept_expires_at: string | null
          accepted_amount: number | null
          accepted_at: string | null
          buyer_countered: boolean
          buyer_id: string
          closed_reason: string | null
          created_at: string
          current_amount: number
          id: string
          list_price: number
          product_id: string
          seller_countered: boolean
          seller_id: string
          status: string
          turn_expires_at: string | null
          updated_at: string
          used_order_id: string | null
        }
        Insert: {
          accept_expires_at?: string | null
          accepted_amount?: number | null
          accepted_at?: string | null
          buyer_countered?: boolean
          buyer_id: string
          closed_reason?: string | null
          created_at?: string
          current_amount: number
          id?: string
          list_price: number
          product_id: string
          seller_countered?: boolean
          seller_id: string
          status?: string
          turn_expires_at?: string | null
          updated_at?: string
          used_order_id?: string | null
        }
        Update: {
          accept_expires_at?: string | null
          accepted_amount?: number | null
          accepted_at?: string | null
          buyer_countered?: boolean
          buyer_id?: string
          closed_reason?: string | null
          created_at?: string
          current_amount?: number
          id?: string
          list_price?: number
          product_id?: string
          seller_countered?: boolean
          seller_id?: string
          status?: string
          turn_expires_at?: string | null
          updated_at?: string
          used_order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "price_offers_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_offers_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_offers_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_offers_used_order_id_fkey"
            columns: ["used_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          accepts_offers: boolean
          availability_count: number
          category: string
          checklist_confirmations: Json
          condition: string | null
          cover_image: string
          created_at: string
          description: string | null
          details: Json
          embedding: string | null
          embedding_generated_at: string | null
          embedding_model: string | null
          history: Json
          id: string
          is_active: boolean
          is_verified: boolean
          other_images: string[] | null
          price: number
          rejected_reason: string | null
          status: string
          store_id: string
          title: string
          updated_at: string
          verification_status: Database["public"]["Enums"]["product_verification_status"]
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          accepts_offers?: boolean
          availability_count?: number
          category: string
          checklist_confirmations?: Json
          condition?: string | null
          cover_image: string
          created_at?: string
          description?: string | null
          details?: Json
          embedding?: string | null
          embedding_generated_at?: string | null
          embedding_model?: string | null
          history?: Json
          id?: string
          is_active?: boolean
          is_verified?: boolean
          other_images?: string[] | null
          price: number
          rejected_reason?: string | null
          status?: string
          store_id: string
          title: string
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["product_verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          accepts_offers?: boolean
          availability_count?: number
          category?: string
          checklist_confirmations?: Json
          condition?: string | null
          cover_image?: string
          created_at?: string
          description?: string | null
          details?: Json
          embedding?: string | null
          embedding_generated_at?: string | null
          embedding_model?: string | null
          history?: Json
          id?: string
          is_active?: boolean
          is_verified?: boolean
          other_images?: string[] | null
          price?: number
          rejected_reason?: string | null
          status?: string
          store_id?: string
          title?: string
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["product_verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          auth_completed: boolean
          bio: string | null
          config: Json
          created_at: string
          currency: string
          expo_push_tokens: string[] | null
          founder_verified_at: string | null
          history: Json
          id: string
          is_founder: boolean
          is_founder_creator: boolean
          is_founder_seller: boolean
          is_verified: boolean
          name: string
          offer_code_object: Json | null
          owner_id_image: string | null
          owner_id_type: string | null
          pan_doc_image: string | null
          pan_number: string | null
          payment_qr_image: string | null
          payment_username: string | null
          phone_number: string | null
          plan: Database["public"]["Enums"]["subscription_plan"]
          profile_image: string | null
          revenue: Json | null
          reviews: Json
          role: Database["public"]["Enums"]["user_role"]
          seller_data: Json | null
          seller_onboarding_completed: boolean
          seller_type: string | null
          signup_step: number
          store_username: string
          thriftcoin: number
          updated_at: string
          verification_rejection_reason: string | null
          verification_status: string
          verification_submitted_at: string | null
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          address?: string | null
          auth_completed?: boolean
          bio?: string | null
          config?: Json
          created_at?: string
          currency?: string
          expo_push_tokens?: string[] | null
          founder_verified_at?: string | null
          history?: Json
          id: string
          is_founder?: boolean
          is_founder_creator?: boolean
          is_founder_seller?: boolean
          is_verified?: boolean
          name: string
          offer_code_object?: Json | null
          owner_id_image?: string | null
          owner_id_type?: string | null
          pan_doc_image?: string | null
          pan_number?: string | null
          payment_qr_image?: string | null
          payment_username?: string | null
          phone_number?: string | null
          plan?: Database["public"]["Enums"]["subscription_plan"]
          profile_image?: string | null
          revenue?: Json | null
          reviews?: Json
          role?: Database["public"]["Enums"]["user_role"]
          seller_data?: Json | null
          seller_onboarding_completed?: boolean
          seller_type?: string | null
          signup_step?: number
          store_username: string
          thriftcoin?: number
          updated_at?: string
          verification_rejection_reason?: string | null
          verification_status?: string
          verification_submitted_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          address?: string | null
          auth_completed?: boolean
          bio?: string | null
          config?: Json
          created_at?: string
          currency?: string
          expo_push_tokens?: string[] | null
          founder_verified_at?: string | null
          history?: Json
          id?: string
          is_founder?: boolean
          is_founder_creator?: boolean
          is_founder_seller?: boolean
          is_verified?: boolean
          name?: string
          offer_code_object?: Json | null
          owner_id_image?: string | null
          owner_id_type?: string | null
          pan_doc_image?: string | null
          pan_number?: string | null
          payment_qr_image?: string | null
          payment_username?: string | null
          phone_number?: string | null
          plan?: Database["public"]["Enums"]["subscription_plan"]
          profile_image?: string | null
          revenue?: Json | null
          reviews?: Json
          role?: Database["public"]["Enums"]["user_role"]
          seller_data?: Json | null
          seller_onboarding_completed?: boolean
          seller_type?: string | null
          signup_step?: number
          store_username?: string
          thriftcoin?: number
          updated_at?: string
          verification_rejection_reason?: string | null
          verification_status?: string
          verification_submitted_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      referral_apply_attempts: {
        Row: {
          attempted_at: string
          code: string
          error_code: string | null
          id: number
          success: boolean
          user_id: string
        }
        Insert: {
          attempted_at?: string
          code: string
          error_code?: string | null
          id?: number
          success: boolean
          user_id: string
        }
        Update: {
          attempted_at?: string
          code?: string
          error_code?: string | null
          id?: number
          success?: boolean
          user_id?: string
        }
        Relationships: []
      }
      referral_events: {
        Row: {
          actor_user_id: string | null
          created_at: string
          event_type: string
          id: number
          metadata: Json
          referral_id: string | null
        }
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          event_type: string
          id?: number
          metadata?: Json
          referral_id?: string | null
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          event_type?: string
          id?: number
          metadata?: Json
          referral_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referral_events_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "referrals"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_users: {
        Row: {
          commission_expires_at: string
          created_at: string
          id: string
          referral_id: string
          referred_email: string
          referred_user_id: string
        }
        Insert: {
          commission_expires_at?: string
          created_at?: string
          id?: string
          referral_id: string
          referred_email: string
          referred_user_id: string
        }
        Update: {
          commission_expires_at?: string
          created_at?: string
          id?: string
          referral_id?: string
          referred_email?: string
          referred_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_users_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "referrals"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          code: string
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          max_redemptions: number | null
          referrer_email: string
          referrer_id: string
        }
        Insert: {
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_redemptions?: number | null
          referrer_email: string
          referrer_id: string
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_redemptions?: number | null
          referrer_email?: string
          referrer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reserved_subdomains: {
        Row: {
          name: string
        }
        Insert: {
          name: string
        }
        Update: {
          name?: string
        }
        Relationships: []
      }
      thriftcoin_settings: {
        Row: {
          cod_reward_percent: number
          coins_per_npr: number
          esewa_reward_percent: number
          gateway_fee_percent: number
          id: number
          onboarding_bonus: number
          updated_at: string
        }
        Insert: {
          cod_reward_percent?: number
          coins_per_npr?: number
          esewa_reward_percent?: number
          gateway_fee_percent?: number
          id?: number
          onboarding_bonus?: number
          updated_at?: string
        }
        Update: {
          cod_reward_percent?: number
          coins_per_npr?: number
          esewa_reward_percent?: number
          gateway_fee_percent?: number
          id?: number
          onboarding_bonus?: number
          updated_at?: string
        }
        Relationships: []
      }
      tickets: {
        Row: {
          admin_notes: string | null
          attachments: string[] | null
          created_at: string
          email: string | null
          full_name: string
          history: Json
          id: string
          message: string
          phone: string
          priority: Database["public"]["Enums"]["ticket_priority"]
          resolved_at: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          subject: string
          updated_at: string
        }
        Insert: {
          admin_notes?: string | null
          attachments?: string[] | null
          created_at?: string
          email?: string | null
          full_name: string
          history?: Json
          id?: string
          message: string
          phone: string
          priority?: Database["public"]["Enums"]["ticket_priority"]
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          subject: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          attachments?: string[] | null
          created_at?: string
          email?: string | null
          full_name?: string
          history?: Json
          id?: string
          message?: string
          phone?: string
          priority?: Database["public"]["Enums"]["ticket_priority"]
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_order_note: {
        Args: { p_note: Json; p_order_id: string }
        Returns: undefined
      }
      admin_review_fraud_signal: {
        Args: { p_note?: string; p_signal_id: string }
        Returns: Json
      }
      apply_referral_code_atomic: {
        Args: { p_code: string; p_user_email: string; p_user_id: string }
        Returns: Json
      }
      award_thriftcoin_for_order: {
        Args: { p_order_id: string }
        Returns: number
      }
      change_referral_code_atomic: {
        Args: { p_user_id: string }
        Returns: Json
      }
      check_email_exists: { Args: { email_to_check: string }; Returns: boolean }
      cleanup_expired_payment_metadata: { Args: never; Returns: undefined }
      create_buyer_cod_order: {
        Args: {
          p_buyer_email: string
          p_buyer_name: string
          p_buyer_notes?: string
          p_buyer_phone: string
          p_city: string
          p_district: string
          p_offer_code?: string
          p_order_code: string
          p_product_id: string
          p_quantity: number
          p_seller_id: string
          p_shipping_fee: number
          p_shipping_option: string
          p_street: string
        }
        Returns: {
          id: string
          order_code: string
        }[]
      }
      create_buyer_coin_order: {
        Args: {
          p_buyer_email: string
          p_buyer_name: string
          p_buyer_notes?: string
          p_buyer_phone: string
          p_city: string
          p_district: string
          p_order_code: string
          p_product_id: string
          p_quantity: number
          p_seller_id: string
          p_shipping_fee: number
          p_shipping_option: string
          p_street: string
        }
        Returns: {
          id: string
          order_code: string
        }[]
      }
      credit_thriftcoin_purchase: {
        Args: { p_reference_code?: string; p_transaction_uuid: string }
        Returns: number
      }
      expire_price_offers: { Args: never; Returns: number }
      get_price_offer_for_checkout: {
        Args: { p_offer_id: string; p_product_id: string; p_quantity?: number }
        Returns: Json
      }
      get_order_receipt: { Args: { p_order_id: string }; Returns: Json }
      get_thriftcoin_settings: {
        Args: never
        Returns: {
          cod_reward_percent: number
          coins_per_npr: number
          esewa_reward_percent: number
          gateway_fee_percent: number
          id: number
          onboarding_bonus: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "thriftcoin_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_user_auth_method: {
        Args: { email_to_check: string }
        Returns: string
      }
      log_referral_event: {
        Args: {
          p_actor_user_id: string
          p_event_type: string
          p_metadata?: Json
          p_referral_id: string
        }
        Returns: undefined
      }
      mark_order_read: {
        Args: { p_admin_email: string; p_order_id: string }
        Returns: undefined
      }
      process_order_refund_atomic: {
        Args: { p_order_id: string; p_reason?: string }
        Returns: Json
      }
      purge_unconfirmed_users: { Args: never; Returns: undefined }
      record_offer_code_usage: {
        Args: {
          p_client_email: string
          p_discount_amount: number
          p_discount_percent: number
          p_discounted_items_total: number
          p_final_amount: number
          p_items_subtotal: number
          p_offer_code_id: string
          p_order_id: string
          p_owner_user_id: string
        }
        Returns: undefined
      }
      refund_thriftcoin_for_order: {
        Args: { p_order_id: string }
        Returns: number
      }
      semantic_product_search: {
        Args: {
          match_count?: number
          match_threshold?: number
          query_embedding: string
        }
        Returns: {
          availability_count: number
          category: string
          cover_image: string
          created_at: string
          description: string
          id: string
          other_images: string[]
          price: number
          similarity: number
          status: string
          store_id: string
          title: string
          updated_at: string
        }[]
      }
      settle_price_offer_payment: {
        Args: { p_offer_id: string; p_order_id: string; p_unit_price: number }
        Returns: boolean
      }
      toggle_referral_code_atomic: {
        Args: { p_user_id: string }
        Returns: Json
      }
      update_thriftcoin_settings: {
        Args: {
          p_cod_reward_percent: number
          p_coins_per_npr: number
          p_esewa_reward_percent: number
          p_onboarding_bonus: number
        }
        Returns: {
          cod_reward_percent: number
          coins_per_npr: number
          esewa_reward_percent: number
          gateway_fee_percent: number
          id: number
          onboarding_bonus: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "thriftcoin_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      validate_offer_code_for_checkout: {
        Args: { p_code: string; p_items_subtotal: number; p_seller_id: string }
        Returns: {
          code: string
          discount_amount: number
          discount_percent: number
          discounted_items_total: number
          expires_at: string
          items_subtotal: number
          offer_code_id: string
        }[]
      }
      verify_founder_access: {
        Args: { p_code: string; p_email: string }
        Returns: {
          id: string
          is_approved: boolean
          is_creator: boolean
          is_seller: boolean
        }[]
      }
    }
    Enums: {
      deletion_request_status: "pending" | "approved" | "rejected" | "completed"
      order_status:
        | "pending"
        | "completed"
        | "cancelled"
        | "refunded"
        | "delivered"
        | "shipping"
        | "processing"
        | "returned"
      payment_request_status: "pending" | "approved" | "rejected" | "released"
      product_status: "available" | "out_of_stock"
      product_verification_status: "pending" | "verified" | "rejected"
      subscription_plan: "BASIC" | "SILVER" | "GOLD"
      ticket_priority: "low" | "medium" | "high" | "urgent"
      ticket_status: "open" | "in_progress" | "resolved" | "closed"
      user_role: "ADMIN" | "USER" | "MODERATOR"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      deletion_request_status: ["pending", "approved", "rejected", "completed"],
      order_status: [
        "pending",
        "completed",
        "cancelled",
        "refunded",
        "delivered",
        "shipping",
        "processing",
        "returned",
      ],
      payment_request_status: ["pending", "approved", "rejected", "released"],
      product_status: ["available", "out_of_stock"],
      product_verification_status: ["pending", "verified", "rejected"],
      subscription_plan: ["BASIC", "SILVER", "GOLD"],
      ticket_priority: ["low", "medium", "high", "urgent"],
      ticket_status: ["open", "in_progress", "resolved", "closed"],
      user_role: ["ADMIN", "USER", "MODERATOR"],
    },
  },
} as const
