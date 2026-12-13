LOCAL_PATH := $(call my-dir)

include $(CLEAR_VARS)
LOCAL_MODULE := cpu_affinity
LOCAL_SRC_FILES := cpu_affinity.c
LOCAL_CFLAGS := -Wall -Wextra -Werror -O2
LOCAL_LDFLAGS := -Wl,-z,max-page-size=16384
include $(BUILD_SHARED_LIBRARY)
